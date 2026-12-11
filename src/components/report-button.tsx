"use client";

import { Flag, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/supabase/use-auth";
import { Button, Notice, buttonClass } from "./ui";

type Kind = "abuse" | "spam" | "incorrect_info" | "unavailable" | "allergen_discrepancy" | "station_hours" | "copyright" | "other";

const KIND_LABELS: Record<Kind, string> = {
  abuse: "Harassment or offensive content",
  copyright: "This uses my photo or writing without permission (copyright)",
  spam: "Spam or advertising",
  incorrect_info: "Incorrect price, nutrition or description",
  unavailable: "Not available right now",
  allergen_discrepancy: "Allergen or dietary info looks wrong",
  station_hours: "A station opens or closes at different times (tell us which and when)",
  other: "Something else",
};

export function ReportButton({
  targetType,
  targetId,
  label,
  kinds,
  compact = false,
}: {
  targetType: "review" | "photo" | "food" | "profile" | "location";
  targetId: string;
  label: string;
  kinds: Kind[];
  compact?: boolean;
}) {
  const { sb, user, configured } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);

  if (!configured) return null;

  async function submit() {
    if (!sb) return;
    setStatus("sending");
    const { error } = await sb.from("reports").insert({ target_type: targetType, target_id: targetId, kind, details: details.trim() || null });
    setStatus(error ? "error" : "sent");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (user ? setOpen(true) : router.push("/auth"))}
        className={cn(compact ? "inline-flex items-center gap-1 text-muted hover:text-text" : buttonClass("ghost", "sm"))}
      >
        <Flag className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden /> {label}
      </button>
      {open && (
        <dialog ref={ref} aria-labelledby={titleId} onClose={() => setOpen(false)} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-5 text-text backdrop:bg-black/50">
          <div className="mb-3 flex items-center justify-between">
            <h2 id={titleId} className="font-display text-lg font-bold">
              {label}
            </h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="rounded-full p-1 text-muted hover:bg-surface-2">
              <X className="h-5 w-5" />
            </button>
          </div>
          {status === "sent" ? (
            <Notice title="Thanks, report received">
              A moderator will review it. Community reports never overwrite official allergen data automatically; corrections are verified first.
            </Notice>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <fieldset className="space-y-2">
                <legend className="sr-only">Reason</legend>
                {kinds.map((k) => (
                  <label key={k} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="accent-[var(--primary)]" />
                    {KIND_LABELS[k]}
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm">
                <span className="font-semibold">Details (optional)</span>
                <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 1000))} rows={3} className="mt-1 w-full rounded-xl border border-border bg-bg p-2" />
              </label>
              {status === "error" && <p className="text-sm text-danger">Couldn&apos;t send the report. You may have hit the hourly limit.</p>}
              <div className="flex justify-end">
                <Button type="submit" disabled={status === "sending"}>
                  Send report
                </Button>
              </div>
            </form>
          )}
        </dialog>
      )}
    </>
  );
}
