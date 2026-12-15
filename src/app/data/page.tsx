import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { DataSourceStamp, STALE_AFTER_HOURS } from "@/components/data-source-stamp";
import { Prose } from "@/components/prose";
import { Card, Notice, PageHeader } from "@/components/ui";
import { getHours, getIngestionRuns, getMenuDay, getStationHoursDoc, type ResponseEvidence } from "@/lib/data";
import { getLocation } from "@/lib/locations";
import { formatCampusDateTime, isOlderThan } from "@/lib/time";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Data sources and proof",
  description: "When and where every MacFoody dataset was retrieved from McMaster's official sites, and how to check it.",
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-border py-2 sm:grid-cols-[13rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function When({ iso }: { iso: string | null | undefined }) {
  if (!iso) return <span className="text-muted">not recorded</span>;
  return <time dateTime={iso}>{formatCampusDateTime(iso)}</time>;
}

function Hash({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted">not recorded</span>;
  return <code className="break-all text-xs">{value}</code>;
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-primary underline">
      {children}
    </a>
  );
}

function RunLink({ url }: { url: string | null | undefined }) {
  if (!url) return <span className="text-muted">not recorded (local run or older file)</span>;
  return (
    <>
      <ExtLink href={url}>GitHub Actions log</ExtLink>{" "}
      <span className="text-muted">(visible to the maintainer while the repository is private)</span>
    </>
  );
}

function Evidence({ e }: { e: ResponseEvidence | null | undefined }) {
  if (!e) return <Row label="Proof">Not recorded for this file (recording started December 13, 2026).</Row>;
  return (
    <>
      <Row label="Address requested">
        <ExtLink href={e.url}>{e.url}</ExtLink>
      </Row>
      <Row label="Server's reply">HTTP {e.status} {e.status === 200 ? "(OK)" : ""}</Row>
      <Row label="Server's own clock">
        <When iso={e.serverDate} />
      </Row>
      <Row label="Size received">{e.bytes.toLocaleString("en-CA")} bytes</Row>
      <Row label="SHA-256 fingerprint">
        <Hash value={e.sha256} />
      </Row>
    </>
  );
}

export default async function DataPage() {
  const [day, hours, stations, runs] = await Promise.all([getMenuDay(), getHours(), getStationHoursDoc(), getIngestionRuns()]);
  const r = day.retrieval;
  const menuStale = isOlderThan(day.fetchedAt, STALE_AFTER_HOURS);
  const dishes = new Set(day.items.map((i) => i.id)).size;

  return (
    <div className="space-y-6">
      <PageHeader title="Data sources and proof" subtitle="Exactly when and where every piece of MacFoody's data was retrieved, so you can check it" />

      {(menuStale || day.isFallback) && (
        <Notice tone="warning" title="The menu may be out of date">
          The latest menu was retrieved more than {STALE_AFTER_HOURS} hours ago{day.isFallback ? " and today's menu is missing" : ""}. Check the official page before relying on it.
        </Notice>
      )}

      <Card className="p-5 text-sm">
        <h2 className="font-display text-lg font-bold">Today&apos;s menu, prices and nutrition</h2>
        <DataSourceStamp className="mt-2" what="Menu" fetchedAt={day.fetchedAt} sourceUrl={day.sourceUrl} serverDate={r?.serverDate} />
        <dl className="mt-4">
          <Row label="Official page">{day.sourceUrl ? <ExtLink href={day.sourceUrl}>{day.sourceUrl}</ExtLink> : "unknown"}</Row>
          <Row label="Retrieved (MacFoody's clock)">
            <When iso={day.fetchedAt} />
          </Row>
          {r ? (
            <>
              <Row label="Server's own clock">
                <When iso={r.serverDate} />
              </Row>
              <Row label="Server's reply">HTTP {r.httpStatus ?? "?"} {r.httpStatus === 200 ? "(OK)" : ""}</Row>
              <Row label="Date printed on the official page">{r.sourceMenuDate ?? "not found"}</Row>
              <Row label="Menu page size">{r.pageBytes?.toLocaleString("en-CA") ?? "?"} bytes</Row>
              <Row label="Menu page fingerprint (SHA-256)">
                <Hash value={r.pageSha256} />
              </Row>
              <Row label="Station reports downloaded">{r.stationReports}</Row>
              <Row label="Station reports fingerprint">
                <Hash value={r.stationReportsSha256} />
              </Row>
              <Row label="Sync job">
                <RunLink url={r.runUrl} />
              </Row>
            </>
          ) : (
            <Row label="Proof">Not recorded for this file (recording started December 13, 2026). The next sync adds it.</Row>
          )}
          <Row label="Dishes in this menu">{dishes.toLocaleString("en-CA")}</Row>
        </dl>
      </Card>

      <Card className="p-5 text-sm">
        <h2 className="font-display text-lg font-bold">Opening hours</h2>
        {hours ? (
          <>
            <DataSourceStamp className="mt-2" what="Hours" fetchedAt={hours.fetchedAt} sourceUrl={hours.sourceUrl} serverDate={hours.retrieval?.serverDate} retrievedFrom={hours.retrieval?.url} />
            <dl className="mt-4">
              <Row label="Official page">
                <ExtLink href={hours.sourceUrl}>{hours.sourceUrl}</ExtLink>
              </Row>
              <Row label="Retrieved (MacFoody's clock)">
                <When iso={hours.fetchedAt} />
              </Row>
              <Evidence e={hours.retrieval} />
              <Row label="Sync job">
                <RunLink url={hours.retrieval?.runUrl} />
              </Row>
            </dl>
          </>
        ) : (
          <p className="mt-2 text-muted">Hours haven&apos;t been retrieved.</p>
        )}
      </Card>

      <Card className="p-5 text-sm">
        <h2 className="font-display text-lg font-bold">Station and sub-menu hours</h2>
        {stations ? (
          <>
            <p className="mt-2 text-muted">
              Parsed from each location&apos;s menu page on hospitality.mcmaster.ca. Retrieved <When iso={stations.fetchedAt} />.
            </p>
            <div className="mt-3 space-y-4">
              {Object.entries(stations.locations).map(([slug, loc]) => (
                <details key={slug} className="rounded-xl border border-border p-3">
                  <summary className="cursor-pointer font-semibold">
                    {getLocation(slug)?.name ?? slug} <span className="font-normal text-muted">· {loc.sections.length} {loc.sections.length === 1 ? "schedule" : "schedules"}</span>
                  </summary>
                  <dl className="mt-2">
                    {loc.retrieval ? (
                      <Evidence e={loc.retrieval} />
                    ) : (
                      <Row label="Official page">
                        <ExtLink href={loc.sourceUrl}>{loc.sourceUrl}</ExtLink>
                      </Row>
                    )}
                  </dl>
                </details>
              ))}
            </div>
            <dl className="mt-2">
              <Row label="Sync job">
                <RunLink url={stations.runUrl} />
              </Row>
            </dl>
          </>
        ) : (
          <p className="mt-2 text-muted">Station hours haven&apos;t been retrieved.</p>
        )}
      </Card>

      <Card className="p-5 text-sm">
        <h2 className="font-display text-lg font-bold">Recent syncs</h2>
        <p className="mt-1 text-muted">The last 2 days. The sync runs automatically just after midnight, before breakfast and around lunch (Toronto time), and retries if today&apos;s menu couldn&apos;t be loaded.</p>
        <div className="mt-3 overflow-x-auto rounded-lg focus-visible:outline-2" tabIndex={0} role="region" aria-label="Recent syncs table">
          <table className="w-full min-w-[34rem] text-left">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Started</th>
                <th className="py-2 pr-3 font-semibold">Result</th>
                <th className="py-2 pr-3 font-semibold">Menu date</th>
                <th className="py-2 pr-3 font-semibold">Dishes</th>
                <th className="py-2 pr-3 font-semibold">Requests</th>
                <th className="py-2 font-semibold">Problems</th>
              </tr>
            </thead>
            <tbody>
              {runs.filter((run, i) => i === 0 || !isOlderThan(run.startedAt, 48)).map((run) => (
                <tr key={run.startedAt} className="border-t border-border">
                  <td className="py-2 pr-3">
                    <When iso={run.startedAt} />
                  </td>
                  <td className={run.status === "success" ? "py-2 pr-3 text-success" : "py-2 pr-3 text-warning"}>{run.status}</td>
                  <td className="py-2 pr-3">{run.dates.map((d) => d.date).join(", ") || "—"}</td>
                  <td className="py-2 pr-3">{run.offerings.toLocaleString("en-CA")}</td>
                  <td className="py-2 pr-3">{run.requests}</td>
                  <td className="py-2">{run.errors.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Prose>
        <h2>How to check it yourself</h2>
        <ol>
          <li>
            Open the{" "}
            <a href="https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today" target="_blank" rel="noopener noreferrer">
              official MacNutrition menu
            </a>{" "}
            and pick a location and station.
          </li>
          <li>Compare a few prices, calories and allergens with the same dish on MacFoody. They should match exactly; MacFoody never edits official values.</li>
          <li>If the official page changed after the retrieval time shown above, MacFoody catches up at the next sync. If something doesn&apos;t match, use <strong>Report an issue</strong> on the dish page.</li>
        </ol>
        <h2>What the proof means</h2>
        <ul>
          <li>
            <strong>Server&apos;s own clock</strong> is the time McMaster&apos;s server stamped on its reply (the HTTP <code>Date</code> header), not a time MacFoody made up.
          </li>
          <li>
            <strong>Date printed on the official page</strong> is the menu date McMaster&apos;s page itself showed; a sync is rejected if it doesn&apos;t match the day requested.
          </li>
          <li>
            <strong>Fingerprints</strong> (SHA-256) identify the exact bytes received. The official pages include changing session details, so they won&apos;t reproduce later, but they tie each dataset to one specific download.
          </li>
          <li>Every sync is logged above, including failed ones. A failed sync never overwrites the last good data.</li>
        </ul>
        <p>
          MacFoody is an independent student project; the data belongs to McMaster University. See <Link href="/about">About</Link>.
        </p>
      </Prose>
    </div>
  );
}
