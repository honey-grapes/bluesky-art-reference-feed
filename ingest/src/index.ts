import { Jetstream, isCreate } from "@bsky/jetstream";
import { toQueueMessage } from "./message.js";
import { validateMessage } from "./validate.js";
import { connectQueue, addToQueue, closeQueue } from "./queue.js";

const SERVICE = "https://jetstream.us-east.bsky.network";
const TIME_LIMIT = 60 * 1000;
//const PRINT_EVERY = 60 * 1000;

const jetstream = new Jetstream(SERVICE);
let rejected = 0;
let queued = 0;
let skipped = 0;
let failed = 0;
const start = performance.now();

function printStats() {
  const sec = (performance.now() - start) / 1000;
  const min = (performance.now() - start) / 60000;
  console.log(
    "Stats in %f min:\n Total queued: %f\n Total rejected: %f\n Total skipped: %f\n Total failed: %f\n Queued per sec: %f\n Rejected per sec: %f\n Skipped per sec: %f\n Failed per sec: %f\n ",
    min,
    queued,
    rejected,
    skipped,
    failed,
    (queued / sec).toFixed(1),
    (rejected / sec).toFixed(1),
    (skipped / sec).toFixed(1),
    (failed / sec).toFixed(1),
  );
}

async function handleShutdown(signal: NodeJS.Signals) {
  printStats();
  await closeQueue();
  process.exit(0);
}

process.once("SIGINT", handleShutdown);
process.once("SIGTERM", handleShutdown);

await connectQueue();
for await (const evt of jetstream.live({
  collections: ["app.bsky.feed.post"], // Receive only post events
  kinds: ["commit"], // Receive only commit events
})) {
  if (performance.now() - start >= TIME_LIMIT) {
    break;
  }

  if (!isCreate(evt)) {
    continue;
  }

  const msg = toQueueMessage(evt);
  if (msg === null) {
    skipped++;
    continue;
  }
  const result = validateMessage(msg);
  if (!result.ok) {
    rejected++;
    console.warn("invalid message", result.errors);
    continue;
  }

  try {
    await addToQueue(result.message);
    queued++;
  } catch (err) {
    failed++;
    console.log("error in add to queue", err); //Retry to be implemented
  }
}
printStats();
await closeQueue();
