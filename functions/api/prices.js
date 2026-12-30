// GreekPrep estimated shopping cost.
// Live source: PosoKanei (posokanei.gov.gr) undocumented web-app API,
// https://api.posokanei.gov.gr POST /products/search (see unofficial PyPI
// package "posokanei"). It may refuse non-browser clients (403); in that
// case we fall back to typical Greek supermarket prices below and say so
// in the response (source:"fallback") so the UI never claims live data
// it does not have. Per-query results are edge-cached for 6 hours to be
// polite to a public service.

// name -> [search term, fallback EUR per kg (or per piece), min sane, max sane]
const MAP = {
  "Στήθος κοτόπουλο": ["κοτόπουλο φιλέτο στήθος", 7.5, 3, 16],
  "Ψαρονέφρι": ["ψαρονέφρι χοιρινό", 9, 4, 18],
  "Ψαρονέφρι χοιρινό": ["ψαρονέφρι χοιρινό", 9, 4, 18],
  "Κιμάς γαλοπούλας": ["κιμάς γαλοπούλας", 8, 3.5, 16],
  "Κιμάς μοσχαρίσιος άπαχος": ["κιμάς μοσχαρίσιος", 12, 5, 22],
  "Μοσχάρι άπαχο": ["μοσχάρι νουά", 14, 6, 26],
  "Σολομός φιλέτο": ["σολομός φιλέτο", 18, 8, 35],
  "Τσιπούρα φιλέτο": ["τσιπούρα", 16, 6, 32],
  "Χταπόδι": ["χταπόδι", 16, 6, 35],
  "Γαρίδες καθαρισμένες": ["γαρίδες κατεψυγμένες", 14, 5, 32],
  "Τόνος σε νερό": ["τόνος σε νερό κονσέρβα", 14, 6, 30],
  "Γιαούρτι 0%": ["γιαούρτι στραγγιστό 0%", 3.5, 1.2, 8],
  "Γιαούρτι 2%": ["γιαούρτι στραγγιστό 2%", 3.5, 1.2, 8],
  "Φέτα light": ["φέτα light", 11, 4, 24],
  "Cottage cheese": ["cottage cheese", 8, 3, 18],
  "Τζατζίκι 2%": ["τζατζίκι", 6, 2, 14],
  "Γάλα ελαφρύ": ["γάλα ελαφρύ 1,5%", 1.3, 0.6, 3],
  "Ασπράδια αυγού": ["ασπράδι αυγού", 6, 2, 14],
  "Πουτίγκα πρωτεΐνης": ["πουτίγκα πρωτεΐνης", 9, 3, 20],
  "Παρμεζάνα": ["παρμεζάνα", 22, 8, 45],
  "Κεφαλοτύρι light": ["κεφαλοτύρι", 16, 6, 32],
  "Τυρί light τριμμένο": ["τυρί τριμμένο light", 12, 4, 26],
  "Αυγά": ["αυγά", 0.35, 0.1, 1.2],
  "Πατάτες": ["πατάτες", 1.0, 0.3, 3],
  "Γλυκοπατάτα": ["γλυκοπατάτα", 2.5, 0.8, 6],
  "Ντομάτα": ["ντομάτες", 2.0, 0.6, 6],
  "Ντομάτα κονκασέ": ["ντομάτα κονκασέ κονσέρβα", 3.0, 1, 8],
  "Σάλτσα ντομάτας": ["σάλτσα ντομάτας", 3.0, 1, 9],
  "Αγγούρι": ["αγγούρι", 2.0, 0.6, 6],
  "Ανάμεικτη σαλάτα": ["σαλάτα ανάμεικτη", 6.0, 2, 16],
  "Καρότο": ["καρότα", 1.2, 0.4, 4],
  "Κολοκυθάκια": ["κολοκυθάκια", 2.0, 0.6, 6],
  "Μελιτζάνα": ["μελιτζάνες", 2.0, 0.6, 6],
  "Κρεμμύδι": ["κρεμμύδια", 1.0, 0.3, 3.5],
  "Κρεμμύδι & ντομάτα": ["κρεμμύδια", 1.6, 0.5, 5],
  "Πιπεριά": ["πιπεριές", 3.5, 1, 9],
  "Μπρόκολο": ["μπρόκολο", 3.0, 1, 8],
  "Σπανάκι": ["σπανάκι", 4.0, 1.2, 10],
  "Χόρτα εποχής": ["χόρτα", 3.0, 1, 9],
  "Αρακάς & καρότο κατεψυγμένα": ["αρακάς κατεψυγμένος", 3.0, 1, 8],
  "Ελιές": ["ελιές", 9.0, 3, 22],
  "Λεμόνι": ["λεμόνια", 0.5, 0.15, 1.5],
  "Μήλο": ["μήλα", 0.7, 0.2, 2],
  "Μπανάνα": ["μπανάνες", 0.5, 0.15, 1.5],
  "Πιπεριές για γέμισμα": ["πιπεριές για γέμισμα", 0.8, 0.25, 2.5],
  "Βρώμη": ["βρώμη νιφάδες", 2.0, 0.7, 6],
  "Ρύζι (ξηρό)": ["ρύζι", 2.0, 0.7, 6],
  "Ρύζι (ωμό)": ["ρύζι", 2.0, 0.7, 6],
  "Ρύζι μπασμάτι (ξηρό)": ["ρύζι μπασμάτι", 3.0, 1, 8],
  "Ρύζι μπασμάτι (ωμό)": ["ρύζι μπασμάτι", 3.0, 1, 8],
  "Μακαρόνια ολικής (ξηρά)": ["μακαρόνια ολικής", 2.5, 0.8, 7],
  "Μακαρόνια ολικής (ωμά)": ["μακαρόνια ολικής", 2.5, 0.8, 7],
  "Κριθαράκι (ξηρό)": ["κριθαράκι", 2.5, 0.8, 7],
  "Κινόα (ωμή)": ["κινόα", 7.0, 2.5, 16],
  "Φακές (ωμές)": ["φακές", 2.5, 0.8, 7],
  "Φάβα (ξηρή)": ["φάβα", 4.0, 1.5, 10],
  "Ρεβίθια βρασμένα": ["ρεβίθια κονσέρβα", 3.0, 1, 8],
  "Ελαιόλαδο": ["ελαιόλαδο extra virgin", 9.0, 4, 20],
  "Ψωμί ολικής": ["ψωμί ολικής άλεσης", 3.5, 1.2, 9],
  "Πίτα ολικής": ["πίτα ολικής", 0.4, 0.12, 1.2],
  "Μέλι": ["μέλι", 12.0, 4, 30],
  "Καρύδια": ["καρύδια ψίχα", 14.0, 5, 32],
  "Whey πρωτεΐνη": ["πρωτεΐνη whey", 35.0, 12, 80],
  "Μπισκότο κανέλας": ["μπισκότα κανέλας", 8.0, 2.5, 20],
  "Τριμμένη φρυγανιά": ["φρυγανιά τριμμένη", 4.0, 1.2, 10],
  "Φρυγανιά τριμμένη": ["φρυγανιά τριμμένη", 4.0, 1.2, 10],
  "Ρίγανη & μουστάρδα": ["μουστάρδα", 8.0, 2, 20],
};
const CAT_FALLBACK = { meat: 10, dairy: 5, produce: 2.5, dry: 4 };

const HEADERS = {
  "Accept": "application/json",
  "Content-Type": "application/json",
  "Origin": "https://posokanei.gov.gr",
  "Referer": "https://posokanei.gov.gr/",
  "X-Platform": "flutter-web",
  "X-App-Version": "1.0.0",
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:143.0) Gecko/20100101 Firefox/143.0",
};

function median(a) {
  a.sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const RETAILER_NAMES = { sklavenitis:"Σκλαβενίτης", ab_vasilopoulos:"ΑΒ Βασιλόπουλος", lidl:"Lidl",
  my_market:"My Market", masoutis:"Μασούτης", kritikos:"Κρητικός", galaxias:"Γαλαξίας",
  market_in:"Market In", bazaar:"Bazaar", efresh:"e-fresh", thanopoulos:"Θανόπουλος" };
function retailerUnitPrices(prod, lo, hi){
  const out = {};
  const lists = [prod.retailer_prices, prod.retailerPrices, prod.prices].filter(Array.isArray);
  for (const list of lists) for (const rp of list){
    if (!rp || typeof rp !== "object") continue;
    const id = String(rp.retailer || rp.retailer_id || rp.retailerId || rp.store || "").trim();
    if (!id) continue;
    const v = [rp.price_normalized, rp.unit_price, rp.normalized_price, rp.price]
      .find(x => typeof x === "number" && x >= lo && x <= hi);
    if (v != null) (out[id] = out[id] || []).push(v);
  }
  return out;
}
// Comparison from per-item retailer unit prices. Missing retailer/item
// prices fall back to the item's current estimated cost, coverage is
// reported, and no comparison is invented without live retailer data.
function buildComparison(out){
  const retailers = {};
  let covered = 0;
  for (const i of out){
    const ids = Object.keys(i.retailers || {});
    if (ids.length) covered++;
    for (const id of ids) retailers[id] = true;
  }
  const ids = Object.keys(retailers);
  if (covered < Math.ceil(out.length/2) || ids.length < 2) return null;
  const costAt = (i,id) => {
    const up = i.retailers && i.retailers[id];
    return up == null ? i.cost : (i.perPiece ? up*Math.ceil(i.qty) : up*i.qty/1000);
  };
  const cats = ["meat","dairy","produce","dry"].filter(c=>out.some(i=>i.cat===c));
  const totals = ids.map(id=>({ id, name: RETAILER_NAMES[id]||id,
    total: Math.round(out.reduce((a,i)=>a+costAt(i,id),0)*100)/100,
    covered: out.filter(i=>i.retailers && i.retailers[id]!=null).length }))
    .sort((a,b)=>a.total-b.total);
  const catBest = {};
  for (const c of cats){
    const opts = ids.map(id=>({ id, name: RETAILER_NAMES[id]||id,
      total: out.filter(i=>i.cat===c).reduce((a,i)=>a+costAt(i,id),0) })).sort((a,b)=>a.total-b.total);
    catBest[c] = { id: opts[0].id, name: opts[0].name, total: Math.round(opts[0].total*100)/100 };
  }
  // Best split of whole categories across at most 3 supermarkets.
  let best = null;
  const combos = Math.pow(ids.length, cats.length);
  for (let n=0;n<combos;n++){
    let x=n; const assign={}; const used=new Set(); let total=0;
    for (const c of cats){ const id=ids[x%ids.length]; x=Math.floor(x/ids.length);
      assign[c]=id; used.add(id);
      total += out.filter(i=>i.cat===c).reduce((a,i)=>a+costAt(i,id),0); }
    if (used.size>3) continue;
    if (!best || total<best.total) best={ total, assign, stores:[...used] };
  }
  const splitGroups = {};
  for (const c of cats){ const id=best.assign[c];
    (splitGroups[id]=splitGroups[id]||{id,name:RETAILER_NAMES[id]||id,cats:[],total:0});
    splitGroups[id].cats.push(c);
    splitGroups[id].total += out.filter(i=>i.cat===c).reduce((a,i)=>a+costAt(i,id),0); }
  const split = Object.values(splitGroups).map(g=>({...g,total:Math.round(g.total*100)/100}))
    .sort((a,b)=>b.total-a.total);
  const splitTotal = Math.round(best.total*100)/100;
  return { retailers: totals, cheapest: totals[0], catBest, split, splitTotal,
    savings: Math.round((totals[0].total-splitTotal)*100)/100,
    coveredItems: covered, itemCount: out.length };
}

// Live unit price (EUR/kg, EUR/l or EUR/piece) for one search term, or null.
async function liveUnitPrice(term, lo, hi, perPiece) {
  const cacheKey = new Request("https://greekprep-prices-cache.local/" +
    encodeURIComponent(term) + (perPiece ? "?pc=1" : ""));
  let cache = null;
  try { cache = caches.default; const hit = await cache.match(cacheKey); if (hit) { const c = await hit.json(); return (c && typeof c === "object") ? c : { price: c, retailers: {} }; } } catch (e) {}
  let price = null; const perRetailer = {};
  try {
    const r = await fetch("https://api.posokanei.gov.gr/products/search", {
      method: "POST", headers: HEADERS,
      body: JSON.stringify({ title: term, page: 1, page_size: 12, sort_by: "unit_price", sort_order: "asc" }),
    });
    if (r.ok) {
      const data = await r.json();
      const vals = [];
      for (const p of (data.products || [])) {
        const unit = String(p.unit || "").toLowerCase();
        const isPiece = /τεμ|pcs|piece/.test(unit);
        if (perPiece !== isPiece) continue;
        if (!perPiece && unit && !/^(kg|l|lt|λίτρο|κιλό)/.test(unit)) continue;
        const v = p.price_stats && p.price_stats.min_unit_price;
        if (typeof v === "number" && v >= lo && v <= hi) vals.push(v);
        const rp = retailerUnitPrices(p, lo, hi);
        for (const [id, arr] of Object.entries(rp)) (perRetailer[id] = perRetailer[id] || []).push(...arr);
      }
      if (vals.length) price = Math.round(median(vals) * 100) / 100;
      const retailers = {};
      for (const [id, arr] of Object.entries(perRetailer)) retailers[id] = Math.round(median(arr)*100)/100;
      if (price !== null || Object.keys(retailers).length) price = { price, retailers };
    }
  } catch (e) { price = null; }
  if (cache && price !== null) {
    try {
      await cache.put(cacheKey, new Response(JSON.stringify(price),
        { headers: { "Cache-Control": "public, max-age=21600", "Content-Type": "application/json" } }));
    } catch (e) {}
  }
  return price;
}

export async function onRequestPost(context) {
  let body;
  try { body = await context.request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const items = Array.isArray(body.items) ? body.items.slice(0, 48) : [];
  if (!items.length) return Response.json({ error: "no items" }, { status: 400 });

  // One live lookup per distinct search term, in parallel; polite via edge cache.
  const jobs = new Map();
  for (const it of items) {
    const m = MAP[it.name];
    if (!m) continue;
    const perPiece = it.unit === "τεμ.";
    const key = m[0] + "|" + perPiece;
    if (!jobs.has(key)) jobs.set(key, liveUnitPrice(m[0], m[2], m[3], perPiece));
  }
  const live = new Map();
  await Promise.all([...jobs.entries()].map(async ([k, p]) => live.set(k, await p)));

  let total = 0, liveCount = 0;
  const byCat = {}, out = [];
  for (const it of items) {
    const m = MAP[it.name];
    const perPiece = it.unit === "τεμ.";
    const liveRes = m ? live.get(m[0] + "|" + perPiece) : null;
    let unitPrice = liveRes ? liveRes.price : null;
    let source = "posokanei";
    if (unitPrice == null) { unitPrice = m ? m[1] : (CAT_FALLBACK[it.cat] || 4); source = "fallback"; }
    else liveCount++;
    const qty = Math.max(0, Number(it.qty) || 0);
    const cost = perPiece ? unitPrice * Math.ceil(qty) : unitPrice * qty / 1000;
    total += cost;
    byCat[it.cat] = (byCat[it.cat] || 0) + cost;
    out.push({ name: it.name, cat: it.cat, qty, unitPrice: Math.round(unitPrice * 100) / 100,
               perPiece, cost: Math.round(cost * 100) / 100, source,
               q: m ? m[0] : null, lo: m ? m[2] : null, hi: m ? m[3] : null,
               retailers: liveRes ? (liveRes.retailers || {}) : {} });
  }
  const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 100) / 100]));
  return Response.json({
    total: Math.round(total * 100) / 100,
    byCat: round(byCat),
    items: out,
    source: liveCount === 0 ? "fallback" : (liveCount === out.length ? "posokanei" : "mixed"),
    liveCount, itemCount: out.length, comparison: buildComparison(out),
    ts: new Date().toISOString(),
  }, { headers: { "Cache-Control": "private, max-age=300" } });
}
