"use client";

/**
 * First-pass nudity check that runs in the browser (nsfwjs, MobileNetV2),
 * so obviously explicit photos are refused before they're uploaded. The
 * photo never leaves the device for this check.
 *
 * It isn't the only safeguard: a detector can be wrong or bypassed, so every
 * photo also waits for a moderator's approval before anyone else can see it.
 * If the detector can't run (old browser, no WebGL), the upload goes ahead and
 * moderator approval still applies.
 */
import type { NSFWJS } from "nsfwjs/core";

let modelPromise: Promise<NSFWJS> | null = null;

function loadModel(): Promise<NSFWJS> {
  modelPromise ??= (async () => {
    const tf = await import("@tensorflow/tfjs");
    tf.enableProdMode();
    const [{ load }, { MobileNetV2Model }] = await Promise.all([import("nsfwjs/core"), import("nsfwjs/models/mobilenet_v2")]);
    return load("MobileNetV2", { modelDefinitions: [MobileNetV2Model] });
  })().catch((e) => {
    modelPromise = null;
    throw e;
  });
  return modelPromise;
}

/** Start downloading the detector early (e.g. when the review form opens). */
export function warmPhotoScreen(): void {
  loadModel().catch(() => {});
}

export type ScreenResult = { ok: true; checked: boolean } | { ok: false; reason: string };

export interface Scores {
  Drawing: number;
  Hentai: number;
  Neutral: number;
  Porn: number;
  Sexy: number;
}

/** Decision rule, kept separate so it can be unit tested. */
export function judge(s: Scores): ScreenResult {
  if (s.Porn + s.Hentai >= 0.5 || s.Sexy >= 0.75) {
    return { ok: false, reason: "This photo looks like it may contain nudity or sexual content, so it can't be posted. Please choose a photo of the food." };
  }
  return { ok: true, checked: true };
}

export async function screenPhoto(image: Blob): Promise<ScreenResult> {
  let model: NSFWJS;
  try {
    model = await loadModel();
  } catch {
    return { ok: true, checked: false };
  }
  const bitmap = await createImageBitmap(image);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 224;
    canvas.height = 224;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, 224, 224);
    const predictions = await model.classify(canvas, 5);
    const scores: Scores = { Drawing: 0, Hentai: 0, Neutral: 0, Porn: 0, Sexy: 0 };
    for (const p of predictions) scores[p.className as keyof Scores] = p.probability;
    return judge(scores);
  } catch {
    return { ok: true, checked: false };
  } finally {
    bitmap.close();
  }
}
