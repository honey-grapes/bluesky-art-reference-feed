export interface IndexedImage {
  index: number;
  image: BlueskyImage;
}

export interface BlueskyImage {
  alt?: string;
  image: {
    mimeType: string;
    size?: number;
    ref: { toString(): string };
  };
  aspectRatio?: { width: number; height: number };
}

interface ImagesEmbed {
  $type: "app.bsky.embed.images";
  images: unknown[];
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

function isAspectRatio(
  value: unknown,
): value is { width: number; height: number } {
  return (
    typeof value === "object" &&
    value != null &&
    "height" in value &&
    "width" in value &&
    typeof value.height === "number" &&
    typeof value.width === "number"
  );
}

function isBlueskyImage(value: unknown): value is BlueskyImage {
  return (
    typeof value === "object" &&
    value != null &&
    "image" in value &&
    typeof value.image === "object" &&
    value.image != null &&
    "mimeType" in value.image &&
    typeof value.image.mimeType === "string" &&
    "ref" in value.image &&
    typeof value.image.ref === "object" &&
    value.image.ref != null &&
    "toString" in value.image.ref &&
    typeof value.image.ref.toString === "function" &&
    (!("alt" in value) || typeof value.alt === "string") &&
    (!("aspectRatio" in value) || isAspectRatio(value.aspectRatio)) &&
    (!("size" in value.image) || typeof value.image.size === "number")
  );
}

// Retrieves images with its original index and whether it's from a post that quoted another post
export function getImages(embed: unknown): {
  images: IndexedImage[];
  isQuote: boolean;
} {
  let raw: unknown[] = [];
  let isQuote = false;
  // Regular image posts
  if (isImagesEmbed(embed)) {
    raw = embed.images;
  }
  // Quoted posts with images
  else if (isRecordWithMediaEmbed(embed) && isImagesEmbed(embed.media)) {
    raw = embed.media.images;
    isQuote = true;
  }

  const images: IndexedImage[] = raw.flatMap((item, index) =>
    isBlueskyImage(item) ? [{ index, image: item }] : [],
  );
  return { images, isQuote };
}
