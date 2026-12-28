import type { QueueMessage } from "./message.js";
import { createClient } from "redis";
import type { RedisArgument } from "redis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
const redisClient = createClient({ url: REDIS_URL });
redisClient.on("error", (err) => console.error("Redis error", err));
// ~4 hours of backlog if the workers stop assuming 1kb per msg (100mb redis memory)
const MAX_LEN = 100000;
const QUEUE_STREAM = process.env.QUEUE_STREAM ?? "images:v1";

export async function addToQueue(msg: QueueMessage): Promise<string> {
  const processedMsg: Record<string, RedisArgument> = {
    v: String(msg.v),
    data: JSON.stringify(msg),
  };
  return redisClient.xAdd(QUEUE_STREAM, "*", processedMsg, {
    TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: MAX_LEN },
  });
}

export async function closeQueue(): Promise<void> {
  if (redisClient.isOpen) await redisClient.close();
}

export async function connectQueue(): Promise<void> {
  await redisClient.connect();
}
