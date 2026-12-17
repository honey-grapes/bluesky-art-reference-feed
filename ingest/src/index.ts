// npm install @bsky/jetstream
import { Jetstream, isCreate } from "@bsky/jetstream";

interface ImagesEmbed {
  $type: "app.bsky.embed.images";
  images: { alt: string; image: unknown }[];
}

function isImage(value: unknown): value is ImagesEmbed {
  return (
    typeof value === "object" &&
    value != null &&
    "$type" in value &&
    value.$type === "app.bsky.embed.images" &&
    "images" in value &&
    Array.isArray(value.images)
  );
}

const start = performance.now();
const jetstream = new Jetstream("https://jetstream.us-east.bsky.network");
let posts = 0;
let imagePosts = 0;
let images = 0;

for await (const evt of jetstream.live({
  collections: ["app.bsky.feed.post"], // Receive only post events
  kinds: ["commit"], // Receive only commit events
})) {
  if (performance.now() - start >= 5000) {
    break;
  }
  if (isCreate(evt)) {
    posts++;
    const embed = evt.commit.record?.embed;
    if (isImage(embed)) {
      imagePosts++;
      images += embed.images.length;
    }
  }
}

const sec = (performance.now() - start) / 1000;
console.log(
  "Total posts in 10 seconds: %f \n Total image posts in 10 seconds: %f \n Total images in 10 seconds: %f \n Posts per second: %f \n Image posts per second: %f \n Images per second %f",
  posts,
  imagePosts,
  images,
  posts / sec,
  imagePosts / sec,
  images / sec,
);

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
