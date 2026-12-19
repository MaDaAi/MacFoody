import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { cleanPhoto, PhotoRejected, sniffImage } from "@/lib/photo-server";
import { PHOTO_MAX_SIDE, THUMB_MAX_SIDE, thumbPath } from "@/lib/supabase/config";

async function makeImage(format: "jpeg" | "png" | "webp", width = 800, height = 600): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .toFormat(format)
    .toBuffer();
}

describe("sniffImage", () => {
  it("recognises real image signatures", async () => {
    expect(sniffImage(await makeImage("jpeg"))).toBe("jpeg");
    expect(sniffImage(await makeImage("png"))).toBe("png");
    expect(sniffImage(await makeImage("webp"))).toBe("webp");
  });

  it("refuses scripts, HTML and SVG", () => {
    for (const text of ["<script>alert(1)</script>", "<!doctype html><html></html>", '<svg xmlns="http://www.w3.org/2000/svg"/>', "#!/bin/sh\nrm -rf /", "GIF89a"]) {
      expect(sniffImage(Buffer.from(text))).toBeNull();
    }
  });
});

describe("cleanPhoto", () => {
  it.each(["jpeg", "png", "webp"] as const)("re-encodes a %s photo to WebP with a thumbnail", async (format) => {
    const out = await cleanPhoto(await makeImage(format, 3000, 2000));
    expect(sniffImage(out.full)).toBe("webp");
    expect(sniffImage(out.thumb)).toBe("webp");
    expect(out.width).toBe(PHOTO_MAX_SIDE);
    expect(out.height).toBe(Math.round((PHOTO_MAX_SIDE * 2000) / 3000));
    const thumbMeta = await sharp(out.thumb).metadata();
    expect(Math.max(thumbMeta.width!, thumbMeta.height!)).toBe(THUMB_MAX_SIDE);
  });

  it("refuses a script renamed to .jpg", async () => {
    await expect(cleanPhoto(Buffer.from("<script>fetch('/steal')</script>"))).rejects.toBeInstanceOf(PhotoRejected);
  });

  it("refuses a fake file that only starts like a JPEG", async () => {
    const fake = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("<script>alert(1)</script>".repeat(20))]);
    await expect(cleanPhoto(fake)).rejects.toBeInstanceOf(PhotoRejected);
  });

  it("drops anything hidden after a real image", async () => {
    const payload = "<script>alert('hidden')</script>";
    const polyglot = Buffer.concat([await makeImage("jpeg"), Buffer.from(payload)]);
    const out = await cleanPhoto(polyglot).catch((e) => e);
    if (out instanceof PhotoRejected) return; // refusing it outright is also fine
    expect(out.full.includes(Buffer.from(payload))).toBe(false);
    expect(out.thumb.includes(Buffer.from(payload))).toBe(false);
  });

  it("strips EXIF metadata such as GPS", async () => {
    const withExif = await sharp(await makeImage("jpeg"))
      .withExif({ IFD0: { Make: "SecretPhone", Model: "X1" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const out = await cleanPhoto(withExif);
    expect((await sharp(out.full).metadata()).exif).toBeUndefined();
    expect(out.full.includes(Buffer.from("SecretPhone"))).toBe(false);
  });

  it("refuses tiny and animated images", async () => {
    await expect(cleanPhoto(await makeImage("png", 40, 40))).rejects.toBeInstanceOf(PhotoRejected);
    const red = await makeImage("png", 200, 200);
    const blue = await sharp({ create: { width: 200, height: 200, channels: 3, background: { r: 0, g: 0, b: 255 } } }).png().toBuffer();
    const animated = await sharp([red, blue], { join: { animated: true } }).webp({ delay: [100, 100], loop: 0 }).toBuffer();
    expect((await sharp(animated, { animated: true }).metadata()).pages).toBe(2);
    await expect(cleanPhoto(animated)).rejects.toBeInstanceOf(PhotoRejected);
  });

  it("refuses empty and oversized uploads", async () => {
    await expect(cleanPhoto(Buffer.alloc(0))).rejects.toBeInstanceOf(PhotoRejected);
    await expect(cleanPhoto(Buffer.alloc(5 * 1024 * 1024, 1))).rejects.toBeInstanceOf(PhotoRejected);
  });
});

describe("thumbPath", () => {
  it("names the thumbnail next to the photo", () => {
    expect(thumbPath("a/b/photo.webp")).toBe("a/b/photo_thumb.webp");
    expect(thumbPath("a/b/old.jpg")).toBe("a/b/old_thumb.jpg");
  });
});
