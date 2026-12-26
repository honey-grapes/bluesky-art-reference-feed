// npm install @bsky/jetstream
import { Jetstream, isCreate } from "@bsky/jetstream";

const HOUR = 3600000;
const PRINT_EVERY = 5 * 60 * 1000;

interface ImagesEmbed {
  $type: "app.bsky.embed.images";
  images: { alt: string; image: unknown }[];
}

interface RecordWithMediaEmbed {
  $type: "app.bsky.embed.recordWithMedia";
  media: unknown;
}

function isImagesEmbed(value: unknown): value is ImagesEmbed {
  return (
    typeof value === "object" &&
    value != null &&
    "$type" in value &&
    value.$type === "app.bsky.embed.images" &&
    "images" in value &&
    Array.isArray(value.images)
  );
}

function isRecordWithMediaEmbed(value: unknown): value is RecordWithMediaEmbed {
  return (
    typeof value === "object" &&
    value != null &&
    "$type" in value &&
    value.$type === "app.bsky.embed.recordWithMedia" &&
    "media" in value
  );
}

const start = performance.now();
function printStats() {
  const sec = (performance.now() - start) / 1000;
  const intervals = (performance.now() - start) / 60000;
  console.log(
    "Stats in %d min: \n Total posts: %f \n Total image posts: %f \n Total images: %f \n Total quoted image posts: %f \n Total quoted images: %f \n Posts per second: %f \n Image posts per second: %f \n Images per second %f \n Quoted image posts per second: %f \n Quoted images per second: %f \n Quoted image posts as %% of image posts: %f%% \n Quoted images as %% of images %f%% \n",
    Math.round(intervals),
    posts,
    imagePosts,
    images,
    quotedImagePosts,
    quotedImages,
    Math.round(posts / sec),
    Math.round(imagePosts / sec),
    Math.round(images / sec),
    Math.round(quotedImagePosts / sec),
    Math.round(quotedImages / sec),
    ((quotedImagePosts / imagePosts) * 100).toFixed(1),
    ((quotedImages / images) * 100).toFixed(1),
  );
}

function handleShutdown(signal: NodeJS.Signals) {
  printStats();
  process.exit(0);
}

process.once("SIGINT", handleShutdown);
process.once("SIGTERM", handleShutdown);

const jetstream = new Jetstream("https://jetstream.us-east.bsky.network");
let posts = 0;
let imagePosts = 0;
let images = 0;
let quotedImagePosts = 0;
let quotedImages = 0;

// Execute function with fixed time delay
const timer = setInterval(printStats, PRINT_EVERY);

for await (const evt of jetstream.live({
  collections: ["app.bsky.feed.post"], // Receive only post events
  kinds: ["commit"], // Receive only commit events
})) {
  if (performance.now() - start >= HOUR) {
    break;
  }
  if (isCreate(evt)) {
    posts++;
    const embed = evt.commit.record?.embed;
    if (isImagesEmbed(embed)) {
      imagePosts++;
      images += embed.images.length;
    } else if (isRecordWithMediaEmbed(embed) && isImagesEmbed(embed.media)) {
      imagePosts++;
      images += embed.media.images.length;
      quotedImagePosts++;
      quotedImages += embed.media.images.length;
    }
  }
}
clearInterval(timer);
printStats();

// Prints every 5 minutes

/*
Example from https://atproto.com/blog/create-post
{
  "$type": "app.bsky.feed.post",
  "text": "example post with multiple images attached",
  "createdAt": "2023-08-07T05:49:35.422015Z",
  "embed": {
    "$type": "app.bsky.embed.images",
    "images": [
      {
        "alt": "brief alt text description of the first image",
        "image": {
          "$type": "blob",
          "ref": {
            "$link": "bafkreibabalobzn6cd366ukcsjycp4yymjymgfxcv6xczmlgpemzkz3cfa"
          },
          "mimeType": "image/webp",
          "size": 760898
        }
      },
      {
        "alt": "brief alt text description of the second image",
        "image": {
          "$type": "blob",
          "ref": {
            "$link": "bafkreif3fouono2i3fmm5moqypwskh3yjtp7snd5hfq5pr453oggygyrte"
          },
          "mimeType": "image/png",
          "size": 13208
        }
      }
    ]
  }
}
*/

/*
Example event with embed
{
  did: 'did:plc:4cujy6q3atr3hbcdmchxhhw2',
  seq: 28885383506,
  time: '2026-12-16T23:48:35.288759Z',
  kind: 'commit',
  commit: {
    operation: 'create',
    collection: 'app.bsky.feed.post',
    rkey: '3n4t5oxqis223',
    rev: '3n4t5ow4u3m2o',
    record: {
      '$type': 'app.bsky.feed.post',
      createdAt: '2026-12-16T23:48:36.699Z',
      embed: [Object],
      langs: [Array],
      text: "Y'all read the comments! It's perfection"
    },
    cid: [Getter]
  }
}
*/
