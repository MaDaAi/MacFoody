"use client";

import { ImagePlus, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { prepareImage, type PreparedImage } from "@/lib/image";
import { BLOCKED_LANGUAGE_MESSAGE, hasBlockedLanguage } from "@/lib/moderation";
import { screenPhoto, warmPhotoScreen } from "@/lib/photo-screen";
import { MAX_PHOTOS_PER_REVIEW } from "@/lib/supabase/config";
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

export function ReviewForm(props: { foodId: string; foodName: string; locationSlug?: string }) {
  return <CommunityGate action="write a review">{(auth) => <Form {...props} auth={auth} />}</CommunityGate>;
}

function Form({ foodId, auth }: { foodId: string; foodName: string; locationSlug?: string; auth: ReturnType<typeof useAuth> }) {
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
  const [checking, setChecking] = useState(false);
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
    setChecking(true);
    try {
      for (const f of Array.from(files).slice(0, MAX_PHOTOS_PER_REVIEW - photos.length)) {
        try {
          const prepared = await prepareImage(f);
          const verdict = await screenPhoto(prepared.full);
          if (!verdict.ok) {
            setError(verdict.reason);
            continue;
          }
          setPhotos((p) => [...p, { prepared, preview: URL.createObjectURL(prepared.thumb) }]);
        } catch (e) {
          setError((e as Error).message);
        }
      }
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    if (overall < 1) {
      setError("Please choose an overall rating.");
      return;
    }
    if (hasBlockedLanguage(body)) {
      setError(BLOCKED_LANGUAGE_MESSAGE);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ foodId, overall, taste: taste || null, portion: portion || null, value: value || null, body: body.trim() || null, visitedOn: visited || null }),
    }).catch(() => null);
    const out = (await res?.json().catch(() => null)) as { id?: string; error?: string } | null;
    if (!res?.ok || !out?.id) {
      setBusy(false);
      setError(out?.error ?? "Couldn't save your review. Please try again.");
      return;
    }
    const failed: string[] = [];
    for (const p of photos) {
      const form = new FormData();
      form.append("photo", p.prepared.full, "photo");
      const up = await fetch(`/api/reviews/${out.id}/photos`, { method: "POST", body: form }).catch(() => null);
      if (!up?.ok) failed.push(((await up?.json().catch(() => null)) as { error?: string } | null)?.error ?? "A photo failed to upload.");
    }
    if (failed.length) {
      setBusy(false);
      setPhotos([]);
      setError(`Your review was saved, but ${failed.length === 1 ? "a photo" : `${failed.length} photos`} couldn't be added: ${failed[0]}`);
      return;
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
          <p className="text-xs text-muted">
            Only upload photos you took of this dish. Location data and other metadata are removed before upload. Photos are checked automatically and appear once a moderator approves them.
          </p>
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
              <label className={cn("grid h-24 w-24 cursor-pointer place-items-center rounded-xl border border-dashed border-border text-muted hover:border-primary hover:text-primary", checking && "pointer-events-none opacity-60")} onPointerEnter={warmPhotoScreen} onFocus={warmPhotoScreen}>
                <ImagePlus className="h-6 w-6" aria-hidden />
                <span className="sr-only">{checking ? "Checking photo" : "Add photos"}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple disabled={checking} className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
          {checking && (
            <p role="status" className="mt-2 text-xs text-muted">
              Checking photo…
            </p>
          )}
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
          <Button type="submit" disabled={busy || checking}>
            {busy ? "Saving…" : existing ? "Update review" : "Post review"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
