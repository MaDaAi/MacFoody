"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { relativeTime } from "@/lib/time";
import { Badge, Button, Card, EmptyState, Notice, Skeleton } from "./ui";

interface Report {
  id: string;
  target_type: "review" | "photo" | "food" | "profile" | "location";
  target_id: string;
  kind: string;
  details: string | null;
  created_at: string;
}

interface PendingPhoto {
  id: string;
  createdAt: string;
  url: string | null;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  foodId: string | null;
  foodName: string | null;
  reviewText: string | null;
}

async function photoAction(body: { id: string; action: "approve" | "reject" | "hide" | "remove"; reason?: string; reportId?: string }): Promise<string | null> {
  const res = await fetch("/api/moderation/photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  return ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "The photo action failed.";
}

interface Appeal {
  id: string;
  user_id: string;
  action_id: string;
  message: string;
  created_at: string;
}

const LINK: Record<Report["target_type"], (id: string) => string | null> = {
  review: () => null,
  photo: () => null,
  food: (id) => `/food/${id}`,
  profile: () => null,
  location: (id) => `/locations/${id}`,
};

export function ModerationQueue() {
  const { sb, profile, loading, configured } = useAuth();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const isMod = profile?.role === "moderator" || profile?.role === "admin";

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    if (!sb || !isMod) return;
    let cancelled = false;
    Promise.all([
      sb.from("reports").select("*").eq("status", "open").order("created_at").limit(100),
      sb.from("appeals").select("*").eq("status", "open").order("created_at").limit(50),
      fetch("/api/moderation/photos", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : { photos: [] }))
        .catch(() => ({ photos: [] })),
    ]).then(([r, a, p]) => {
      if (cancelled) return;
      setReports((r.data as Report[]) ?? []);
      setAppeals((a.data as Appeal[]) ?? []);
      setPending((p as { photos: PendingPhoto[] }).photos ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [sb, isMod, version]);

  if (!configured) return <Notice>Moderation needs the community database (Supabase).</Notice>;
  if (loading) return <Skeleton className="h-40 w-full" />;
  if (!isMod) return <EmptyState title="Moderators only">Sign in with a moderator account to see reports. Access is enforced by the database, not just this page.</EmptyState>;
  if (reports == null) return <Skeleton className="h-40 w-full" />;

  async function act(r: Report, action: "hide" | "remove" | "dismiss_report" | "resolve_report" | "warn" | "restrict" | "ban" | "verify_correction") {
    if (!sb) return;
    const reason = prompt(`Reason for "${action.replace(/_/g, " ")}" (recorded in the audit log):`);
    if (!reason || reason.trim().length < 3) return;
    let targetUser: string | null = null;
    if (r.target_type === "review") {
      if (action === "hide" || action === "remove") await sb.from("reviews").update({ status: action === "hide" ? "hidden" : "removed" }).eq("id", r.target_id);
      const { data } = await sb.from("reviews").select("user_id").eq("id", r.target_id).maybeSingle();
      targetUser = (data as { user_id: string } | null)?.user_id ?? null;
    }
    if (r.target_type === "photo" && (action === "hide" || action === "remove")) {
      // The server also moves or deletes the files, so a hidden photo's link stops working.
      const err = await photoAction({ id: r.target_id, action, reason: reason.trim(), reportId: r.id });
      if (err) {
        setMsg(err);
        return;
      }
    }
    if (r.target_type === "profile") targetUser = r.target_id;
    if ((action === "warn" || action === "restrict" || action === "ban") && targetUser) {
      await sb.from("profiles").update({ status: action === "warn" ? "warned" : action === "restrict" ? "restricted" : "banned" }).eq("id", targetUser);
      await sb.from("moderation_actions").insert({ target_type: "profile", target_id: targetUser, action, reason: reason.trim(), report_id: r.id });
    } else if (r.target_type !== "photo" || (action !== "hide" && action !== "remove")) {
      await sb.from("moderation_actions").insert({ target_type: r.target_type, target_id: r.target_id, action, reason: reason.trim(), report_id: r.id });
    }
    const { error } = await sb.from("reports").update({ status: action === "dismiss_report" ? "dismissed" : "resolved", resolved_at: new Date().toISOString(), resolved_by: profile!.id }).eq("id", r.id);
    setMsg(error ? "Action recorded, but the report couldn't be closed." : "Done.");
    load();
  }

  async function review(p: PendingPhoto, action: "approve" | "reject") {
    const err = await photoAction({ id: p.id, action });
    setMsg(err ?? (action === "approve" ? "Photo approved and now public." : "Photo rejected and deleted."));
    if (!err) setPending((list) => list.filter((x) => x.id !== p.id));
  }

  async function decide(a: Appeal, status: "upheld" | "overturned") {
    if (!sb) return;
    await sb.from("appeals").update({ status }).eq("id", a.id);
    if (status === "overturned") {
      await sb.from("profiles").update({ status: "active" }).eq("id", a.user_id);
      await sb.from("moderation_actions").insert({ target_type: "profile", target_id: a.user_id, action: "unban", reason: "Appeal overturned" });
    }
    load();
  }

  return (
    <div className="space-y-6">
      {msg && <Notice>{msg}</Notice>}
      <div>
        <h3 className="mb-1 font-semibold">Photos waiting for approval ({pending.length})</h3>
        <p className="mb-2 text-sm text-muted">New photos stay private until approved. Approve only clear photos of food that follow the community guidelines; reject anything else.</p>
        {pending.length === 0 ? (
          <p className="text-sm text-muted">Nothing waiting.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((p) => (
              <Card key={p.id} className="overflow-hidden text-sm">
                {p.thumbUrl ? (
                  <a href={p.url ?? p.thumbUrl} target="_blank" rel="noopener noreferrer" className="block bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.thumbUrl} alt={`Photo waiting for approval${p.foodName ? ` for ${p.foodName}` : ""}`} className="h-48 w-full object-contain" />
                  </a>
                ) : (
                  <p className="p-4 text-muted">Preview unavailable.</p>
                )}
                <div className="space-y-2 p-3">
                  <p>
                    {p.foodId ? <Link href={`/food/${p.foodId}`} className="font-semibold underline">{p.foodName ?? p.foodId}</Link> : "Unknown dish"} · <span className="text-muted">{relativeTime(p.createdAt)}</span>
                  </p>
                  {p.reviewText && <p className="line-clamp-3 text-muted">{p.reviewText}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => review(p, "approve")}>Approve</Button>
                    <Button size="sm" variant="danger" onClick={() => review(p, "reject")}>Reject</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Open reports ({reports.length})</h3>
        {reports.length === 0 ? (
          <p className="text-sm text-muted">The queue is empty.</p>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => {
              const href = LINK[r.target_type](r.target_id);
              const isData = ["incorrect_info", "unavailable", "allergen_discrepancy", "station_hours"].includes(r.kind);
              return (
                <Card key={r.id} className="p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.kind === "allergen_discrepancy" ? "danger" : "warning"}>{r.kind.replace(/_/g, " ")}</Badge>
                    <span className="text-muted">
                      {r.target_type} · {href ? <Link href={href} className="underline">{r.target_id}</Link> : <code className="text-xs">{r.target_id}</code>} · {relativeTime(r.created_at)}
                    </span>
                  </div>
                  {r.details && <p className="mt-2">{r.details}</p>}
                  {r.kind === "allergen_discrepancy" && <p className="mt-2 text-xs text-danger">Never change official allergen data from a report alone. Verify with Hospitality Services first.</p>}
                  {r.kind === "copyright" && (
                    <p className="mt-2 text-xs text-muted">
                      Copyright notice: if the complaint names the work, the claimant and the infringing content, forward it to the poster without delay, tell the claimant it was forwarded, and keep a record for six months (Copyright Act s. 41.26). Remove the content if the poster agrees or if it is clearly someone else&apos;s work.
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(r.target_type === "review" || r.target_type === "photo") && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => act(r, "hide")}>Hide</Button>
                        <Button size="sm" variant="secondary" onClick={() => act(r, "remove")}>Remove</Button>
                      </>
                    )}
                    {(r.target_type === "review" || r.target_type === "profile") && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => act(r, "warn")}>Warn user</Button>
                        <Button size="sm" variant="secondary" onClick={() => act(r, "restrict")}>Restrict</Button>
                        <Button size="sm" variant="danger" onClick={() => act(r, "ban")}>Ban</Button>
                      </>
                    )}
                    {isData && <Button size="sm" variant="secondary" onClick={() => act(r, "verify_correction")}>Mark verified</Button>}
                    <Button size="sm" variant="ghost" onClick={() => act(r, "resolve_report")}>Resolve</Button>
                    <Button size="sm" variant="ghost" onClick={() => act(r, "dismiss_report")}>Dismiss</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Open appeals ({appeals.length})</h3>
        {appeals.length === 0 ? (
          <p className="text-sm text-muted">No appeals.</p>
        ) : (
          appeals.map((a) => (
            <Card key={a.id} className="mb-2 p-4 text-sm">
              <p>{a.message}</p>
              <p className="mt-1 text-xs text-muted">{relativeTime(a.created_at)}</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => decide(a, "overturned")}>Overturn</Button>
                <Button size="sm" variant="ghost" onClick={() => decide(a, "upheld")}>Uphold</Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
