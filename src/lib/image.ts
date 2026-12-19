"use client";

/**
 * Prepare a user photo for upload:
 * - checks it really decodes as an image (not just the file extension)
 * - resizes to at most PHOTO_MAX_SIDE px and re-encodes as WebP, which drops EXIF
 *   metadata such as GPS location and camera serial numbers
 * - produces a thumbnail for the preview
 * The server checks and re-encodes the photo again; this keeps the upload small.
 */
import { PHOTO_MAX_SIDE, THUMB_MAX_SIDE } from "./supabase/config";

export const ACCEPTED_INPUT = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const MAX_OUTPUT_BYTES = 4 * 1024 * 1024; // the server accepts up to 4 MB

export interface PreparedImage {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

async function encode(bitmap: ImageBitmap, maxSide: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser can't process images.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
  if (!blob) throw new Error("Couldn't compress the image.");
  return { blob, w, h };
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.size > MAX_INPUT_BYTES) throw new Error("That photo is larger than 15 MB.");
  if (file.type && !ACCEPTED_INPUT.includes(file.type)) throw new Error("Please choose a JPEG, PNG, WebP or HEIC photo.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That file isn't a readable image.");
  }
  try {
    let full = await encode(bitmap, PHOTO_MAX_SIDE, 0.82);
    if (full.blob.size > MAX_OUTPUT_BYTES) full = await encode(bitmap, 1024, 0.7);
    if (full.blob.size > MAX_OUTPUT_BYTES) throw new Error("That photo is too detailed to compress under 4 MB.");
    const thumb = await encode(bitmap, THUMB_MAX_SIDE, 0.75);
    return { full: full.blob, thumb: thumb.blob, width: full.w, height: full.h };
  } finally {
    bitmap.close();
  }
}
