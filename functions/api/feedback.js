export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try { body = await request.json(); } catch { return new Response("bad json", { status: 400 }); }
  const text = String(body.text || "").trim().slice(0, 2000);
  if (!text) return new Response("empty", { status: 400 });
  const key = new Date().toISOString() + "-" + crypto.randomUUID();
  await env.FEEDBACK.put(key, JSON.stringify({
    text,
    ts: new Date().toISOString(),
    country: request.cf?.country || null,
    ua: (request.headers.get("user-agent") || "").slice(0, 200),
  }));
  return Response.json({ ok: true });
}
