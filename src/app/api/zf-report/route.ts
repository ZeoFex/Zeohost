import { NextRequest, NextResponse } from "next/server";
import { allowReport, reportIncident } from "@/lib/monitoring/zeofex-monitor";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

/** Browser errors from this app, passed on to the ZeoFex Workspace. The browser never sees the Workspace secret: this route signs on the server. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowReport(`zf-report:${ip}`)) return NextResponse.json({ error: "Too many reports. Try again in a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 50_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const title = str(b.title, 200);
  if (!title) return NextResponse.json({ ok: true });
  await reportIncident({
    kind: "BROWSER",
    title,
    message: str(b.message, 2000),
    stack: str(b.stack, 8000),
    url: str(b.url, 500),
    data: { userAgent: req.headers.get("user-agent")?.slice(0, 200) },
  });
  return NextResponse.json({ ok: true });
}
