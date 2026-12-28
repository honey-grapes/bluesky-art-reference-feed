import { Jetstream, isCreate } from "@bsky/jetstream";
import { toQueueMessage } from "./message.js";
import { validateMessage } from "./validate.js";

const SERVICE = "https://jetstream.us-east.bsky.network";
const jetstream = new Jetstream(SERVICE);
let rejected = 0;

for await (const evt of jetstream.live({
  collections: ["app.bsky.feed.post"], // Receive only post events
  kinds: ["commit"], // Receive only commit events
})) {
  if (!isCreate(evt)) {
    continue;
  }

  const msg = toQueueMessage(evt);
  const result = validateMessage(msg);
  if (!result.ok) {
    rejected++;
    console.warn("invalid message", result.errors);
    continue;
  }
  //await addToQueue(result.message);
}
