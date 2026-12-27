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

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || request.headers.get("x-feedback-key");
  if (!env.FEEDBACK_KEY || key !== env.FEEDBACK_KEY) return new Response("unauthorized", { status: 401 });
  const list = await env.FEEDBACK.list({ limit: 1000 });
  const items = [];
  for (const k of list.keys) {
    const raw = await env.FEEDBACK.get(k.name);
    try { items.push({ id: k.name, ...JSON.parse(raw) }); } catch { items.push({ id: k.name, text: raw }); }
  }
  items.sort((a, b) => (b.ts || b.id).localeCompare(a.ts || a.id));
  return Response.json({ count: items.length, items });
}
