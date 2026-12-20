"use client";

import { BadgeCheck, ChevronRight, Download, Heart, Pencil, Settings, ShieldAlert, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { MyProfile } from "@/lib/supabase/use-auth";

import { useAuth } from "@/lib/supabase/use-auth";
import { SignOutButton } from "./account";
import { ReviewList } from "./review-list";
import { Button, Card, Notice, Skeleton, buttonClass } from "./ui";

export function ProfileView() {
  const auth = useAuth();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {!auth.configured ? (
          <Notice>Community accounts aren&apos;t connected on this copy of MacFoody. Everything else works without an account.</Notice>
        ) : auth.loading ? (
          <Skeleton className="h-40 w-full" />
        ) : !auth.user ? (
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">Not signed in</h2>
            <p className="mt-1 text-sm text-muted">Sign in to post reviews and photos. Everything else works without an account.</p>
            <Link href="/auth" className={`${buttonClass()} mt-3`}>
              Sign in
            </Link>
          </Card>
        ) : (
          <AccountCard auth={auth} />
        )}
        {auth.user && (
          <section>
            <h2 className="mb-3 font-display text-xl font-bold">My reviews</h2>
            <ReviewList userId={auth.user.id} showFood />
          </section>
        )}
      </div>
      <nav aria-label="Profile shortcuts" className="space-y-2">
        {[
          ["/settings/dietary", "Dietary profile & allergens", SlidersHorizontal],
          ["/favourites", "Favourites", Heart],
          ["/settings", "Settings", Settings],
        ].map(([href, label, Icon]) => {
          const I = Icon as typeof Heart;
          return (
            <Link key={href as string} href={href as string} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm font-semibold hover:border-primary">
              <I className="h-5 w-5 text-primary" aria-hidden /> {label as string}
              <ChevronRight className="ml-auto h-4 w-4 text-muted" aria-hidden />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

interface ModAction {
  id: string;
  action: string;
  reason: string;
  created_at: string;
}

function AccountCard({ auth }: { auth: ReturnType<typeof useAuth> }) {
  if (!auth.profile) return <Skeleton className="h-40 w-full" />;
  return <AccountForm key={auth.profile.id} auth={auth} p={auth.profile} />;
}

function AccountForm({ auth, p }: { auth: ReturnType<typeof useAuth>; p: MyProfile }) {
  const sb = auth.sb!;
  const router = useRouter();
  const [username, setUsername] = useState(p.username);
  const [displayName, setDisplayName] = useState(p.display_name ?? "");
  const [bio, setBio] = useState(p.bio ?? "");
  const [showBadges, setShowBadges] = useState(p.show_badges);
  const [msg, setMsg] = useState<string | null>(null);
  const [actions, setActions] = useState<ModAction[]>([]);
  const [appeal, setAppeal] = useState<{ id: string; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    sb.from("moderation_actions")
      .select("id, action, reason, created_at")
      .eq("target_type", "profile")
      .eq("target_id", p.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => !cancelled && setActions((data as ModAction[]) ?? []));
    return () => {
      cancelled = true;
    };
  }, [p.id, sb]);

  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState({ username: p.username, displayName: p.display_name ?? "", bio: p.bio ?? "" });
  const name = shown.displayName || `@${shown.username}`;

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary-soft font-display text-xl font-bold uppercase text-primary" aria-hidden>
          {name.replace("@", "").slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold">{name}</h2>
          {shown.displayName && <p className="text-sm text-muted">@{shown.username}</p>}
          {p.verified_student && (
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-success">
              <BadgeCheck className="h-4 w-4" aria-hidden /> @mcmaster.ca email
            </p>
          )}
          {shown.bio && <p className="mt-2 text-sm">{shown.bio}</p>}
        </div>
      </div>
      {!editing && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden /> Edit profile
          </Button>
          <Link href={`/u/${shown.username}`} className={buttonClass("ghost", "sm")}>
            View public profile
          </Link>
          {msg && <span role="status" className="self-center text-sm text-muted">{msg}</span>}
        </div>
      )}
      {p.status !== "active" && (
        <Notice tone="warning" title={`Account status: ${p.status}`}>
          A moderator has taken action on your account. You can appeal below.
        </Notice>
      )}
      {editing && (
      <form
        className="grid gap-3 rounded-xl bg-surface-2 p-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!/^[a-z0-9_]{3,24}$/.test(username)) {
            setMsg("Usernames are 3–24 characters: lowercase letters, numbers and underscores.");
            return;
          }
          const res = await fetch("/api/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, displayName: displayName.trim() || null, bio: bio.trim() || null, showBadges }),
          }).catch(() => null);
          const out = (await res?.json().catch(() => null)) as { error?: string } | null;
          if (res?.ok) {
            setShown({ username, displayName: displayName.trim(), bio: bio.trim() });
            setEditing(false);
            setMsg("Saved.");
          } else setMsg(out?.error ?? "Couldn't save.");
        }}
      >
        <label className="block text-sm">
          <span className="font-semibold">Username</span>
          <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Display name</span>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value.slice(0, 40))} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2" />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-semibold">Bio</span>
          <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, 280))} rows={2} className="mt-1 w-full rounded-lg border border-border bg-bg p-2" />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={showBadges} onChange={(e) => setShowBadges(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Show contribution badges
        </label>
        <div className="flex items-center gap-2 sm:col-span-2">
          <Button type="submit" size="sm">
            Save
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setUsername(shown.username);
              setDisplayName(shown.displayName);
              setBio(shown.bio);
              setMsg(null);
              setEditing(false);
            }}
          >
            Cancel
          </Button>
          {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
        </div>
      </form>
      )}

      {actions.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 text-warning" aria-hidden /> Moderation history
          </h3>
          {actions.map((a) => (
            <div key={a.id} className="rounded-xl bg-surface-2 p-3 text-sm">
              <p>
                <strong className="capitalize">{a.action}</strong> · {new Date(a.created_at).toLocaleDateString("en-CA")}
              </p>
              <p className="text-muted">{a.reason}</p>
              {appeal?.id === a.id ? (
                <form
                  className="mt-2 space-y-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const { error } = await sb.from("appeals").insert({ action_id: a.id, message: appeal.text.trim() });
                    setMsg(error ? "Couldn't submit the appeal (you may have appealed already)." : "Appeal submitted.");
                    setAppeal(null);
                  }}
                >
                  <textarea required minLength={10} maxLength={2000} value={appeal.text} onChange={(e) => setAppeal({ id: a.id, text: e.target.value })} rows={3} className="w-full rounded-lg border border-border bg-bg p-2" aria-label="Appeal message" />
                  <Button type="submit" size="sm">
                    Submit appeal
                  </Button>
                </form>
              ) : (
                <button type="button" className="mt-1 text-xs font-semibold text-primary" onClick={() => setAppeal({ id: a.id, text: "" })}>
                  Appeal this decision
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <details className="group border-t border-border pt-3">
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-semibold text-muted hover:text-text">
          Account
          <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <p className="mt-2 text-sm text-muted">Signed in as {auth.user?.email} (never shown publicly)</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <SignOutButton size="sm" />
        <a href="/api/account/export" className={buttonClass("secondary", "sm")}>
          <Download className="h-4 w-4" aria-hidden /> Export my community data
        </a>
        <Button
          variant="danger"
          size="sm"
          onClick={async () => {
            const typed = prompt('This permanently deletes your account, reviews, photos and votes. Type DELETE to confirm.');
            if (typed !== "DELETE") return;
            const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
            const d = await res.json().catch(() => ({}));
            if (res.ok) {
              await sb.auth.signOut();
              router.push("/");
            }
            else setMsg(d.error ?? "Deletion failed.");
          }}
        >
          Delete account
        </Button>
      </div>
      </details>
    </Card>
  );
}
