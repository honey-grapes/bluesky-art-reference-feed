# Art Reference Feed

A real-time computer-vision pipeline over Bluesky's public firehose that finds good drawing references (hands, side profiles, three-quarter views, dynamic poses) and serves them through custom Bluesky feeds, an invite-only Bluesky bot and a Discord agent.

> **Status: in progress.** The ingester works end to end: it reads Bluesky's Jetstream, filters image posts, validates each job against a shared schema, and queues it in Redis Streams. Vision workers, the feed server and the agent are next. See [Roadmap](#roadmap).

## Usage

Collecting drawing references by hand is slow. Bluesky has a public, real-time stream of every post, so references can be found automatically: the pipeline detects features new images and ranks them by quality.

The end goal is two ways to use that index:

- **An invite-only Bluesky bot** that turns a request like "hands gripping a sword, seen from below" into a custom feed, which keeps filling with new matches as they're posted.
- **A Discord agent** that finds the specific poses you ask for, on demand.

## Architecture

```mermaid
flowchart TD
    J[Bluesky Jetstream<br/>WebSocket stream] --> I[Ingester<br/>TypeScript]
    I --> Q[Job queue<br/>Redis Streams]
    Q --> W[Vision workers<br/>Python: CLIP, MediaPipe]
    CDN[Bluesky image CDN] --> W
    W --> P[(Postgres + pgvector<br/>tags, embeddings)]
    W --> R[(Redis<br/>ranked feeds)]
    R --> F[Feed server<br/>Java, Spring Boot]
    F --> A[Bluesky app]
    P --> G[Agent<br/>Python: Bluesky bot, Discord, MCP]
```

| Component        | Tech                                                                | Status                          |
| ---------------- | ------------------------------------------------------------------- | ------------------------------- |
| Ingester         | TypeScript (Node), `@bsky/jetstream`                                | Working                         |
| Queue            | Redis Streams                                                       | Working                         |
| Message contract | JSON Schema, validated with Ajv; TypeScript types generated from it | Working                         |
| Vision workers   | Python, PyTorch, CLIP/SigLIP, MediaPipe                             | Planned                         |
| Storage          | Postgres with pgvector                                              | Running locally, schema planned |
| Feed server      | Java, Spring Boot                                                   | Planned                         |
| Agent            | Python: invite-only Bluesky bot, Discord agent, MCP server          | Planned                         |

## Current measurements

From a 1-minute end-to-end run of the ingester (Dec 2026, laptop):

| Metric                                 | Value   |
| -------------------------------------- | ------- |
| Posts received                         | ~33/sec |
| Image posts after filtering, queued    | ~5/sec  |
| Messages rejected by schema validation | 0       |
| Queue write failures                   | 0       |

A 1-hour measurement also showed bursts of tens of thousands of image posts within minutes from a few accounts, which is why per-account rate limiting is on the roadmap.

## Design decisions

- **Queue between ingestion and vision work.** The stream arrives at tens of posts per second; checking one image takes far longer. The queue absorbs bursts, and workers scale by running more copies.
- **One shared contract.** The queue message is defined once in [`contracts/queue-message.v1.schema.json`](contracts/queue-message.v1.schema.json). The TypeScript type is generated from it, and every message is validated before it is queued, so the TypeScript and Python sides can't drift apart.
- **Untrusted input is checked, not cast.** Post data comes from many different apps, so every field the ingester reads goes through a type guard; malformed images are skipped without dropping the whole post.
- **Server timestamps for ranking.** A post's `createdAt` is set by the author's device and can be wrong or gamed, so ranking uses the time Jetstream saw the event.
- **Bounded memory.** The Redis stream is trimmed to about 100,000 entries (about 4 hours of backlog).

## Roadmap

- [x] Local stack with Docker Compose (Postgres with pgvector, Redis)
- [x] Jetstream counter and traffic measurement
- [x] Queue message schema and generated types
- [x] Ingester: filter, validate, queue
- [ ] Ingester reliability: cursor recovery, deduplication, delete handling, adult-label filtering, reconnects, per-account rate limits
- [ ] Vision worker for hands: CLIP prefilter, MediaPipe Hands, quality filter
- [ ] Hands feed served by a Spring Boot feed server and published on Bluesky
- [ ] Evaluation on a hand-labeled set (precision and recall per stage)
- [ ] More categories: side profiles, three-quarter views
- [ ] Reference agent: invite-only Bluesky bot that builds custom feeds from saved searches
- [ ] Discord agent that finds requested poses on demand
- [ ] Deployment, CI/CD, dashboards, load tests

## Running locally

Requirements: Docker Desktop and Node.js 26.

```bash
# 1. Start Postgres and Redis
cp .env.example .env            # then set POSTGRES_PASSWORD
docker compose up -d

# 2. Run the ingester for one minute
cd ingest
npm install
npm run gen:types
npm run start

# 3. Inspect the queue
docker compose exec redis redis-cli XLEN images:v1
docker compose exec redis redis-cli XREVRANGE images:v1 + - COUNT 1
```

## Repository layout

```
contracts/    shared message schema (source of truth)
ingest/       TypeScript Jetstream consumer
workers/      Python vision workers (planned)
feed-server/  Java Spring Boot feed server (planned)
agent/        Python agent: Bluesky bot, Discord agent, MCP server (planned)
```

## Responsible use

- Detects pose and angle only; never identifies people.
- Never stores images; feeds link to the original posts, and deleted posts are removed.
- Adult-labeled posts are excluded from public feeds.
