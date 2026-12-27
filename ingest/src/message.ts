import { getImages } from "./embeds.js";
import type { QueueMessageV1 } from "./generated/queue-message.js";
export type QueueMessage = QueueMessageV1;

interface CreateEvent {
  did: string;
  time: string;
  commit: {
    rkey: string;
    record: {
      createdAt?: string;
      embed?: unknown;
      langs?: unknown[];
    };
  };
}

// Aspect ratio limits
const MIN_RATIO = 0.2;
const MAX_RATIO = 5;

// Eliminate GIFs
const ALLOWED = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedMime = (typeof ALLOWED)[number];
const isAllowedMime = (m: string): m is AllowedMime =>
  (ALLOWED as readonly string[]).includes(m);

export function toQueueMessage(evt: CreateEvent): QueueMessage | null {
  const { images, isQuote } = getImages(evt.commit.record?.embed);
  const formattedImages = images.flatMap(({ index, image }) => {
    // Eliminate images with size = 0 byte given size exists
    const isSize =
      typeof image.image.size === "undefined" ||
      (typeof image.image.size === "number" && image.image.size > 0);
    // Eliminate extreme ratios given aspect ratio exists
    const isValidDimension =
      typeof image.aspectRatio === "object" &&
      image.aspectRatio !== null &&
      image.aspectRatio.height > 0 &&
      image.aspectRatio.width > 0;
    const ratio =
      isValidDimension && typeof image.aspectRatio === "object"
        ? image.aspectRatio.height / image.aspectRatio.width
        : 0;
    const isAspectRatio =
      typeof image.aspectRatio === "undefined" ||
      (ratio >= MIN_RATIO && ratio <= MAX_RATIO);
    if (isAllowedMime(image.image.mimeType) && isSize && isAspectRatio) {
      const formattedAlt = image.alt?.slice(0, 1000);
      return [
        {
          cid: image.image.ref.toString(),
          mimeType: image.image.mimeType,
          index,
          ...(formattedAlt && { alt: formattedAlt }),
          ...(image.aspectRatio && {
            aspectRatio: {
              height: image.aspectRatio?.height,
              width: image.aspectRatio?.width,
            },
          }),
          ...(image.image.size && { size: image.image.size }),
        },
      ];
    }
    return [];
  });
  if (formattedImages.length === 0) return null;

  // Date.parse() returns NaN if createdAt is not recognized as ISO 8601 timestamp
  const rawCreatedAt = evt.commit.record.createdAt;
  const createdAt =
    typeof rawCreatedAt === "string" && !Number.isNaN(Date.parse(rawCreatedAt))
      ? rawCreatedAt
      : undefined;

  // Bluesky only allows for 3 languages max
  const rawLangs = evt.commit.record.langs;
  const langs = Array.isArray(rawLangs)
    ? rawLangs
        .filter((lang): lang is string => typeof lang === "string")
        .slice(0, 3)
    : [];

  return {
    v: 1,
    did: evt.did,
    uri: `at://${evt.did}/app.bsky.feed.post/${evt.commit.rkey}`,
    seenAt: evt.time,
    images: formattedImages,
    isQuote,
    ...(createdAt && { createdAt }),
    ...(langs.length > 0 && { langs }),
  };
}
