"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatCents } from "@/lib/money";
import type { PricePoint } from "@/lib/types";

export function PriceHistoryChart({ points }: { points: PricePoint[] }) {
  if (points.length === 0) return <p className="mt-2 text-sm text-muted">No published prices yet.</p>;
  if (points.length === 1)
    return (
      <p className="mt-2 text-sm text-muted">
        {formatCents(points[0].priceCents)} since {points[0].date}. Changes will appear here.
      </p>
    );
  const data = points.map((p) => ({ date: p.date, price: p.priceCents / 100 }));
  return (
    <div className="mt-3 h-36" role="img" aria-label={`Price changed ${points.length - 1} times, now ${formatCents(points.at(-1)!.priceCents)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} domain={["auto", "auto"]} />
          <Tooltip formatter={(v) => [`$${Number(v).toFixed(2)}`, "Price"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12 }} />
          <Line type="stepAfter" dataKey="price" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
