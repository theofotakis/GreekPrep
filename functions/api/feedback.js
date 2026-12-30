// Production metrics/feedback store (Cloudflare KV binding FEEDBACK).
//
// Isolation rule: only the production branch (`main`, served on the exact
// production hosts) may write to or read from the production KV.
// Preview deployments (branch `test` -> test.greekprep.pages.dev, unique
// deployment subdomains, localhost) share the same Pages project and KV
// binding, so without this guard a test PLAN_COMPLETED / EMAIL_SIGNUP /
// feedback POST would pollute production numbers even though the code
// change itself never reached production.
function isPreview(context) {
  const branch = context.env && context.env.CF_PAGES_BRANCH;
  if (branch) return branch !== "main";
  const host = new URL(context.request.url).hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" ||
    (host.endsWith(".greekprep.pages.dev") && host !== "greekprep.pages.dev") ||
    (host.endsWith(".greek-meal-planner.pages.dev") && host !== "greek-meal-planner.pages.dev");
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try { body = await request.json(); } catch { return new Response("bad json", { status: 400 }); }
  const text = String(body.text || "").trim().slice(0, 2000);
  if (!text) return new Response("empty", { status: 400 });
  if (isPreview(context)) return Response.json({ ok: true, test: true, stored: false });
  const key = new Date().toISOString() + "-" + crypto.randomUUID();
  await env.FEEDBACK.put(key, JSON.stringify({
    text,
    ts: new Date().toISOString(),
    country: request.cf?.country || null,
    ua: (request.headers.get("user-agent") || "").slice(0, 200),
  }));
  return Response.json({ ok: true, stored: true });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (isPreview(context)) return Response.json({ error: "preview environment: production feedback is not readable here" }, { status: 403 });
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
