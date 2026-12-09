export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function apiBase(): string {
  return (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
}

export async function POST(request: Request) {
  const body = await request.text();
  try {
    const upstream = await fetch(`${apiBase()}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
        "cache-control": "no-cache, no-transform",
      },
    });
  } catch {
    return Response.json({ error: "api down" }, { status: 502 });
  }
}
