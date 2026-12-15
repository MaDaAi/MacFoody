import { AlertTriangle, BadgeCheck, ExternalLink } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import { formatCampusDateTime, formatCampusShort, isOlderThan } from "@/lib/time";

/** Hours after which a dataset is flagged as possibly out of date (sync runs ~3x a day). */
export const STALE_AFTER_HOURS = 30;

function host(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Where a piece of data came from and exactly when it was retrieved, with the
 * official page to compare against and a link to the full proof.
 */
export function DataSourceStamp({
  what,
  fetchedAt,
  sourceUrl,
  serverDate,
  retrievedFrom,
  className,
  compact = false,
  officialLink = false,
}: {
  /** e.g. "Menu, prices and nutrition" */
  what: string;
  fetchedAt: string | null | undefined;
  sourceUrl: string | null | undefined;
  /** The source server's own timestamp for the response, when recorded. */
  serverDate?: string | null;
  /** The address actually downloaded, when it differs from the page people should compare with. */
  retrievedFrom?: string | null;
  className?: string;
  /** One quiet line (source, last update, link to the full proof) for everyday pages. */
  compact?: boolean;
  /** In compact mode, also link the official page (dish pages, so allergy details can be checked). */
  officialLink?: boolean;
}) {
  if (!fetchedAt || !sourceUrl) {
    return (
      <p className={cn("flex items-start gap-1.5 text-xs text-warning", className)}>
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{what}: no record of when this was retrieved.</span>
      </p>
    );
  }
  const stale = isOlderThan(fetchedAt, STALE_AFTER_HOURS);
  if (compact) {
    return (
      <p className={cn("flex flex-wrap items-center gap-x-1.5 text-xs text-muted", className)}>
        {stale ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden /> : <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden />}
        <span>
          {what} from McMaster · updated{" "}
          <time dateTime={fetchedAt} title={formatCampusDateTime(fetchedAt)}>
            {formatCampusShort(fetchedAt)}
          </time>
          {stale && <span className="text-warning"> (may be out of date)</span>}
        </span>
        {officialLink && (
          <>
            <span aria-hidden>·</span>
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center gap-1 font-semibold text-primary hover:underline">
              Official page <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </>
        )}
        <span aria-hidden>·</span>
        <Link href="/data" className="inline-flex min-h-6 items-center font-semibold text-primary hover:underline">
          Sources
        </Link>
      </p>
    );
  }
  return (
    <div className={cn("text-xs text-muted", className)}>
      <p className="flex items-start gap-1.5">
        {stale ? (
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
        ) : (
          <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
        )}
        <span>
          {what} retrieved from <strong className="font-semibold text-text">{host(retrievedFrom ?? sourceUrl)}</strong> on{" "}
          <time dateTime={fetchedAt} className="font-semibold text-text">
            {formatCampusDateTime(fetchedAt)}
          </time>
          {serverDate && <> (McMaster&apos;s server answered at {formatCampusDateTime(serverDate)})</>}.
          {stale && <strong className="text-warning"> This is more than {STALE_AFTER_HOURS} hours old and may be out of date.</strong>}
        </span>
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 pl-5">
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center gap-1 font-semibold text-primary hover:underline">
          Compare with the official page <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        <Link href="/data" className="inline-flex min-h-6 items-center font-semibold text-primary hover:underline">
          Proof and sync history
        </Link>
      </p>
    </div>
  );
}
