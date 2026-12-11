"use client";

import { ImagePlus, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { prepareImage, type PreparedImage } from "@/lib/image";
import { MAX_PHOTOS_PER_REVIEW, PHOTO_BUCKET } from "@/lib/supabase/config";
import { uid } from "@/lib/store";
import type { useAuth } from "@/lib/supabase/use-auth";
import { CommunityGate } from "./community-gate";
import { Button, Card, Notice } from "./ui";

interface Existing {
  id: string;
  overall: number;
  taste: number | null;
  portion: number | null;
  value: number | null;
  body: string | null;
  visited_on: string | null;
}

function StarInput({ label, value, onChange, required }: { label: string; value: number; onChange: (v: number) => void; required?: boolean }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">
        {label}
        {required && <span className="text-danger"> *</span>}
      </legend>
      <div className="mt-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer">
            <input type="radio" name={label} value={n} checked={value === n} onChange={() => onChange(n)} className="peer sr-only" required={required && n === 1} />
            <Star className={cn("h-8 w-8 rounded peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--ring)]", n <= value ? "fill-accent text-accent" : "text-border")} aria-hidden />
            <span className="sr-only">
              {n} star{n > 1 ? "s" : ""}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ReviewForm(props: { foodId: string; foodName: string; locationSlug: string }) {
  return <CommunityGate action="write a review">{(auth) => <Form {...props} auth={auth} />}</CommunityGate>;
}

function Form({ foodId, foodName, locationSlug, auth }: { foodId: string; foodName: string; locationSlug: string; auth: ReturnType<typeof useAuth> }) {
  const router = useRouter();
  const sb = auth.sb!;
  const userId = auth.user!.id;
  const [existing, setExisting] = useState<Existing | null>(null);
  const [overall, setOverall] = useState(0);
  const [taste, setTaste] = useState(0);
  const [portion, setPortion] = useState(0);
  const [value, setValue] = useState(0);
  const [body, setBody] = useState("");
  const [visited, setVisited] = useState("");
  const [photos, setPhotos] = useState<{ prepared: PreparedImage; preview: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    sb.from("reviews")
      .select("id, overall, taste, portion, value, body, visited_on")
      .eq("food_id", foodId)
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const r = data as Existing;
        setExisting(r);
        setOverall(r.overall);
        setTaste(r.taste ?? 0);
        setPortion(r.portion ?? 0);
        setValue(r.value ?? 0);
        setBody(r.body ?? "");
        setVisited(r.visited_on ?? "");
      });
  }, [sb, foodId, userId]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.preview)), [photos]);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    for (const f of Array.from(files).slice(0, MAX_PHOTOS_PER_REVIEW - photos.length)) {
      try {
        const prepared = await prepareImage(f);
        setPhotos((p) => [...p, { prepared, preview: URL.createObjectURL(prepared.thumb) }]);
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }

  async function submit() {
    if (overall < 1) {
      setError("Please choose an overall rating.");
      return;
    }
    setBusy(true);
    setError(null);
    const payload = {
      food_id: foodId,
      food_name: foodName,
      location_slug: locationSlug,
      overall,
      taste: taste || null,
      portion: portion || null,
      value: value || null,
      body: body.trim() || null,
      visited_on: visited || null,
    };
    const res = existing
      ? await sb.from("reviews").update(payload).eq("id", existing.id).select("id").single()
      : await sb.from("reviews").insert(payload).select("id").single();
    if (res.error || !res.data) {
      setBusy(false);
      setError(res.error?.message.includes("rate limit") ? "You've posted a lot recently. Please try again later." : "Couldn't save your review. Please try again.");
      return;
    }
    const reviewId = (res.data as { id: string }).id;
    for (const p of photos) {
      const base = `${userId}/${reviewId}/${uid()}`;
      const up = await sb.storage.from(PHOTO_BUCKET).upload(`${base}.webp`, p.prepared.full, { contentType: "image/webp", upsert: false });
      if (up.error) {
        setError("Your review was saved, but a photo failed to upload.");
        continue;
      }
      await sb.storage.from(PHOTO_BUCKET).upload(`${base}_thumb.webp`, p.prepared.thumb, { contentType: "image/webp", upsert: false });
      await sb.from("review_photos").insert({ review_id: reviewId, storage_path: `${base}.webp`, width: p.prepared.width, height: p.prepared.height });
    }
    router.push(`/food/${foodId}`);
    router.refresh();
  }

  return (
    <Card className="p-5">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {existing && <Notice>You&apos;ve reviewed this before, so saving will update your review.</Notice>}
        <StarInput label="Overall" value={overall} onChange={setOverall} required />
        <div className="grid gap-4 sm:grid-cols-3">
          <StarInput label="Taste" value={taste} onChange={setTaste} />
          <StarInput label="Portion size" value={portion} onChange={setPortion} />
          <StarInput label="Value for money" value={value} onChange={setValue} />
        </div>
        <label className="block text-sm">
          <span className="font-semibold">Your review</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 2000))} rows={5} placeholder="What was good? What would you change? Was it worth the price?" className="mt-1 w-full rounded-xl border border-border bg-bg p-3" />
          <span className="mt-1 block text-right text-xs text-muted">{body.length}/2000</span>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">When did you have it?</span>
          <input type="date" value={visited} onChange={(e) => setVisited(e.target.value)} className="mt-1 h-11 rounded-xl border border-border bg-bg px-3" />
        </label>
        <div>
          <p className="text-sm font-semibold">Photos (optional, up to {MAX_PHOTOS_PER_REVIEW})</p>
          <p className="text-xs text-muted">Only upload photos you took of this dish. Location data and other metadata are removed before upload.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <div key={p.preview} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt={`Selected photo ${i + 1}`} className="h-24 w-24 rounded-xl object-cover" />
                <button type="button" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`} className="absolute -right-2 -top-2 rounded-full bg-surface p-1 shadow">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS_PER_REVIEW && (
              <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-xl border border-dashed border-border text-muted hover:border-primary hover:text-primary">
                <ImagePlus className="h-6 w-6" aria-hidden />
                <span className="sr-only">Add photos</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
              </label>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <p className="text-xs text-muted">By posting you agree to the community guidelines. Be honest and kind; reviews are public.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : existing ? "Update review" : "Post review"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
