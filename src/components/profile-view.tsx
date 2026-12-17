"use client";

import { BadgeCheck, Download, Heart, Settings, ShieldAlert, SlidersHorizontal, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { MyProfile } from "@/lib/supabase/use-auth";

import { useHydrated, useStore } from "@/lib/store";
import { useAuth } from "@/lib/supabase/use-auth";
import { SignOutButton } from "./account";
import { ReviewList } from "./review-list";
import { Button, Card, Notice, Skeleton, buttonClass } from "./ui";

export function ProfileView() {
  const auth = useAuth();
  const store = useStore();
  const hydrated = useHydrated();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {!auth.configured ? (
          <Notice>Community accounts aren&apos;t connected on this copy of MacFoody. Everything else works without an account.</Notice>
        ) : auth.loading ? (
          <Skeleton className="h-40 w-full" />
        ) : !auth.user ? (
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">You&apos;re browsing anonymously</h2>
            <p className="mt-1 text-sm text-muted">Sign in to post reviews and photos. Your tracker works either way.</p>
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
      <aside className="space-y-3">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">On this device</h2>
          {hydrated ? (
            <ul className="mt-2 space-y-1 text-sm text-muted">
              <li>{Object.keys(store.favourites).length} favourites</li>
              <li>{store.transactions.length} purchases</li>
              <li>{store.diary.length} diary entries</li>
            </ul>
          ) : (
            <Skeleton className="h-16" />
          )}
        </Card>
        {[
          ["/settings/dietary", "Dietary profile", SlidersHorizontal],
          ["/favourites", "Favourites", Heart],
          ["/tracker", "Tracker", Wallet],
          ["/settings", "Settings & privacy", Settings],
        ].map(([href, label, Icon]) => {
          const I = Icon as typeof Heart;
          return (
            <Link key={href as string} href={href as string} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm font-semibold hover:border-primary">
              <I className="h-5 w-5 text-primary" aria-hidden /> {label as string}
            </Link>
          );
        })}
      </aside>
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

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">@{p.username}</h2>
          <p className="text-sm text-muted">{auth.user?.email} (never shown publicly)</p>
          {p.verified_student && (
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-success">
              <BadgeCheck className="h-4 w-4" aria-hidden /> Student (@mcmaster.ca email)
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href={`/u/${p.username}`} className={buttonClass("secondary", "sm")}>
            Public profile
          </Link>
          <SignOutButton size="sm" />
        </div>
      </div>
      {p.status !== "active" && (
        <Notice tone="warning" title={`Account status: ${p.status}`}>
          A moderator has taken action on your account. You can appeal below.
        </Notice>
      )}
      <form
        className="grid gap-3 sm:grid-cols-2"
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
          setMsg(res?.ok ? "Saved." : (out?.error ?? "Couldn't save."));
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
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showBadges} onChange={(e) => setShowBadges(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Show contribution badges
        </label>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" size="sm">
            Save profile
          </Button>
          {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
        </div>
      </form>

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

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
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
    </Card>
  );
}
