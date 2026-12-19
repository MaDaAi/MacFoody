import "server-only";

import sharp, { type Metadata } from "sharp";

import { PHOTO_MAX_SIDE, PHOTO_QUALITY, THUMB_MAX_SIDE, THUMB_QUALITY } from "./supabase/config";

/**
 * Server-side photo check. Whatever the browser sends, we only keep pixels:
 * 1. the first bytes must be a real JPEG, PNG or WebP signature (so a script,
 *    HTML page, SVG or other file renamed to .jpg is refused);
 * 2. the image must decode completely, be a single still frame and have sane
 *    dimensions;
 * 3. it is re-encoded from scratch to WebP, which drops metadata (GPS, camera)
 *    and anything hidden after or inside the original file.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit
const MAX_PIXELS = 40_000_000;
const MIN_SIDE = 100;

export class PhotoRejected extends Error {}

export type ImageKind = "jpeg" | "png" | "webp";

/** Identify an image by its magic bytes, ignoring the file name and declared type. */
export function sniffImage(buf: Uint8Array): ImageKind | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => buf[i] === b)) return "png";
  if (buf.length >= 12 && String.fromCharCode(...buf.subarray(0, 4)) === "RIFF" && String.fromCharCode(...buf.subarray(8, 12)) === "WEBP") return "webp";
  return null;
}

export interface CleanPhoto {
  full: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}

export async function cleanPhoto(input: Buffer): Promise<CleanPhoto> {
  if (input.length === 0) throw new PhotoRejected("The photo is empty.");
  if (input.length > MAX_UPLOAD_BYTES) throw new PhotoRejected("That photo is too large.");
  const kind = sniffImage(input);
  if (!kind) throw new PhotoRejected("That file isn't a JPEG, PNG or WebP photo.");

  const opts = { failOn: "warning" as const, limitInputPixels: MAX_PIXELS, animated: false };
  let meta: Metadata;
  try {
    meta = await sharp(input, { ...opts, animated: true }).metadata();
  } catch {
    throw new PhotoRejected("That file isn't a readable photo.");
  }
  if (meta.format !== kind) throw new PhotoRejected("That file isn't a readable photo.");
  if ((meta.pages ?? 1) > 1) throw new PhotoRejected("Animated images aren't allowed.");
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < MIN_SIDE) throw new PhotoRejected("That photo is too small.");

  try {
    const base = sharp(input, opts).rotate(); // apply EXIF orientation, then forget the EXIF
    const full = await base.clone().resize(PHOTO_MAX_SIDE, PHOTO_MAX_SIDE, { fit: "inside", withoutEnlargement: true }).webp({ quality: PHOTO_QUALITY }).toBuffer({ resolveWithObject: true });
    const thumb = await base.clone().resize(THUMB_MAX_SIDE, THUMB_MAX_SIDE, { fit: "inside", withoutEnlargement: true }).webp({ quality: THUMB_QUALITY }).toBuffer();
    return { full: full.data, thumb, width: full.info.width, height: full.info.height };
  } catch {
    throw new PhotoRejected("That file isn't a readable photo.");
  }
}
