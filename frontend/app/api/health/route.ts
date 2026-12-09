export const dynamic = "force-dynamic";

function apiBase(): string {
  return (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
}

export async function GET() {
  try {
    const upstream = await fetch(`${apiBase()}/health`, { cache: "no-store" });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return Response.json({ status: "down" }, { status: 502 });
  }
}
