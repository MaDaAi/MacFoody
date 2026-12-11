import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

function Mark({ size, maskable }: { size: number; maskable: boolean }) {
  const pad = maskable ? size * 0.12 : 0;
  const inner = size - pad * 2;
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: maskable ? "#7a003c" : "transparent" }}>
      <svg width={inner} height={inner} viewBox="0 0 40 40">
        <rect width="40" height="40" rx={maskable ? 0 : 12} fill="#7a003c" />
        <path d="M8 20h24a12 12 0 0 1-24 0Z" fill="#fff" />
        <path d="M20 17c0-5 3-8 8-9-0.5 5-3.5 8.5-8 9Z" fill="#fdbf57" />
        <path d="M19 17c-1-3-3.5-5-6.5-5.5 0.4 3.2 2.6 5.3 6.5 5.5Z" fill="#fdbf57" opacity="0.75" />
      </svg>
    </div>
  );
}

export async function GET(req: Request, ctx: RouteContext<"/pwa-icon/[size]">) {
  const { size: raw } = await ctx.params;
  const size = Number(raw);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = new URL(req.url).searchParams.get("maskable") === "1";
  return new ImageResponse(<Mark size={size} maskable={maskable} />, {
    width: size,
    height: size,
    headers: { "Cache-Control": "public, max-age=86400, immutable" },
  });
}
