// GreekPrep estimated shopping cost.
// Live source: PosoKanei (posokanei.gov.gr) undocumented web-app API,
// https://api.posokanei.gov.gr POST /products/search (see unofficial PyPI
// package "posokanei"). It may refuse non-browser clients (403); in that
// case we fall back to typical Greek supermarket prices below and say so
// in the response (source:"fallback") so the UI never claims live data
// it does not have. Per-query results are edge-cached for 6 hours to be
// polite to a public service.

// name -> [[search terms: primary + Greek synonyms], fallback EUR/kg (or/piece), min sane, max sane]
// Coverage: terms are tried in order until enough sane live prices/retailers
// are found. Bounds are widened in code (see effBounds) and outliers trimmed
// around the median, so a wider net does not mean accepting junk prices.
const MAP = {
  "Στήθος κοτόπουλο": [["κοτόπουλο φιλέτο στήθος", "φιλέτο κοτόπουλο", "κοτόπουλο στήθος", "στήθος κοτόπουλου"], 7.5, 3, 16],
  "Ψαρονέφρι": [["ψαρονέφρι χοιρινό", "ψαρονέφρι", "χοιρινό ψαρονέφρι"], 9, 4, 18],
  "Ψαρονέφρι χοιρινό": [["ψαρονέφρι χοιρινό", "ψαρονέφρι", "χοιρινό ψαρονέφρι"], 9, 4, 18],
  "Κιμάς γαλοπούλας": [["κιμάς γαλοπούλας", "κιμάς γαλοπούλα", "γαλοπούλα κιμάς"], 8, 3.5, 16],
  "Κιμάς μοσχαρίσιος άπαχος": [["κιμάς μοσχαρίσιος", "μοσχαρίσιος κιμάς", "κιμάς μοσχάρι"], 12, 5, 22],
  "Μοσχάρι άπαχο": [["μοσχάρι νουά", "μοσχάρι", "μοσχαρίσιο κρέας"], 14, 6, 26],
  "Σολομός φιλέτο": [["σολομός φιλέτο", "σολομός", "φιλέτο σολομού"], 18, 8, 35],
  "Τσιπούρα φιλέτο": [["τσιπούρα", "τσιπούρες", "φιλέτο τσιπούρας"], 16, 6, 32],
  "Χταπόδι": [["χταπόδι", "χταπόδι κατεψυγμένο"], 16, 6, 35],
  "Γαρίδες καθαρισμένες": [["γαρίδες κατεψυγμένες", "γαρίδες", "γαρίδα κατεψυγμένη"], 14, 5, 32],
  "Τόνος σε νερό": [["τόνος σε νερό κονσέρβα", "τόνος κονσέρβα", "τόνος"], 14, 6, 30],
  "Γιαούρτι 0%": [["γιαούρτι στραγγιστό 0%", "γιαούρτι 0%", "γιαούρτι στραγγιστό", "γιαούρτι"], 3.5, 1.2, 8],
  "Γιαούρτι 2%": [["γιαούρτι στραγγιστό 2%", "γιαούρτι 2%", "γιαούρτι στραγγιστό", "γιαούρτι"], 3.5, 1.2, 8],
  "Φέτα light": [["φέτα light", "φέτα", "τυρί φέτα light"], 11, 4, 24],
  "Cottage cheese": [["cottage cheese", "τυρί cottage", "cottage"], 8, 3, 18],
  "Τζατζίκι 2%": [["τζατζίκι", "τζατζίκι γιαούρτι"], 6, 2, 14],
  "Γάλα ελαφρύ": [["γάλα ελαφρύ 1,5%", "γάλα 1,5%", "γάλα ελαφρύ", "γάλα"], 1.3, 0.6, 3],
  "Ασπράδια αυγού": [["ασπράδι αυγού", "ασπράδια αυγών", "ασπράδι"], 6, 2, 14],
  "Πουτίγκα πρωτεΐνης": [["πουτίγκα πρωτεΐνης", "protein pudding", "πουτίγκα protein"], 9, 3, 20],
  "Παρμεζάνα": [["παρμεζάνα", "τυρί παρμεζάνα", "parmesan"], 22, 8, 45],
  "Κεφαλοτύρι light": [["κεφαλοτύρι", "κεφαλοτύρι light", "τυρί κεφαλοτύρι"], 16, 6, 32],
  "Τυρί light τριμμένο": [["τυρί τριμμένο light", "τριμμένο τυρί light", "τυρί τριμμένο"], 12, 4, 26],
  "Αυγά": [["αυγά", "αυγά ελευθέρας βοσκής", "αυγό"], 0.35, 0.1, 1.2],
  "Πατάτες": [["πατάτες", "πατάτα", "πατάτες φούρνου"], 1.0, 0.3, 3],
  "Γλυκοπατάτα": [["γλυκοπατάτα", "γλυκοπατάτες"], 2.5, 0.8, 6],
  "Ντομάτα": [["ντομάτες", "ντομάτα", "ντομάτες τσαμπί"], 2.0, 0.6, 6],
  "Ντομάτα κονκασέ": [["ντομάτα κονκασέ κονσέρβα", "κονκασέ", "ντομάτα κονκασέ"], 3.0, 1, 8],
  "Σάλτσα ντομάτας": [["σάλτσα ντομάτας", "σάλτσα ντομάτα", "χυμός ντομάτας"], 3.0, 1, 9],
  "Αγγούρι": [["αγγούρι", "αγγούρια"], 2.0, 0.6, 6],
  "Ανάμεικτη σαλάτα": [["σαλάτα ανάμεικτη", "σαλάτα", "ανάμεικτα λαχανικά σαλάτα"], 6.0, 2, 16],
  "Καρότο": [["καρότα", "καρότα φρέσκα"], 1.2, 0.4, 4],
  "Κολοκυθάκια": [["κολοκυθάκια", "κολοκυθάκι"], 2.0, 0.6, 6],
  "Μελιτζάνα": [["μελιτζάνες", "μελιτζάνα φλάσκα"], 2.0, 0.6, 6],
  "Κρεμμύδι": [["κρεμμύδια", "κρεμμύδια ξερά", "κρεμμύδι ξερό"], 1.0, 0.3, 3.5],
  "Κρεμμύδι & ντομάτα": [["κρεμμύδια", "ντομάτες", "κρεμμύδι"], 1.6, 0.5, 5],
  "Πιπεριά": [["πιπεριές", "πιπεριά πράσινη", "πιπεριές χρωματιστές"], 3.5, 1, 9],
  "Μπρόκολο": [["μπρόκολο", "μπρόκολα"], 3.0, 1, 8],
  "Σπανάκι": [["σπανάκι", "σπανάκι φρέσκο", "σπανάκι κατεψυγμένο"], 4.0, 1.2, 10],
  "Χόρτα εποχής": [["χόρτα", "χόρτα βραστά", "βλίτα", "ραδίκια"], 3.0, 1, 9],
  "Αρακάς & καρότο κατεψυγμένα": [["αρακάς κατεψυγμένος", "αρακάς με καρότο", "αρακάς"], 3.0, 1, 8],
  "Ελιές": [["ελιές", "ελιές καλαμών", "ελιές πράσινες"], 9.0, 3, 22],
  "Λεμόνι": [["λεμόνια", "λεμόνι", "λεμόνια φρέσκα"], 0.5, 0.15, 1.5],
  "Μήλο": [["μήλα", "μήλα κόκκινα", "μήλο"], 0.7, 0.2, 2],
  "Μπανάνα": [["μπανάνες", "μπανάνα", "μπανάνες φρέσκες"], 0.5, 0.15, 1.5],
  "Πιπεριές για γέμισμα": [["πιπεριές για γέμισμα", "πιπεριές γεμιστά", "πιπεριά για γέμισμα"], 0.8, 0.25, 2.5],
  "Βρώμη": [["βρώμη νιφάδες", "νιφάδες βρώμης", "βρώμη"], 2.0, 0.7, 6],
  "Ρύζι (ξηρό)": [["ρύζι", "ρύζι καρολίνα", "ρύζι μακρύκοκκο"], 2.0, 0.7, 6],
  "Ρύζι (ωμό)": [["ρύζι", "ρύζι καρολίνα", "ρύζι μακρύκοκκο"], 2.0, 0.7, 6],
  "Ρύζι μπασμάτι (ξηρό)": [["ρύζι μπασμάτι", "μπασμάτι ρύζι"], 3.0, 1, 8],
  "Ρύζι μπασμάτι (ωμό)": [["ρύζι μπασμάτι", "μπασμάτι ρύζι"], 3.0, 1, 8],
  "Μακαρόνια ολικής (ξηρά)": [["μακαρόνια ολικής", "σπαγγέτι ολικής", "ζυμαρικά ολικής"], 2.5, 0.8, 7],
  "Μακαρόνια ολικής (ωμά)": [["μακαρόνια ολικής", "σπαγγέτι ολικής", "ζυμαρικά ολικής"], 2.5, 0.8, 7],
  "Κριθαράκι (ξηρό)": [["κριθαράκι", "κριθαράκι μέτριο", "κριθαράκι ολικής"], 2.5, 0.8, 7],
  "Κινόα (ωμή)": [["κινόα", "κινόα λευκή"], 7.0, 2.5, 16],
  "Φακές (ωμές)": [["φακές", "φακές ψιλές", "φακές χοντρές"], 2.5, 0.8, 7],
  "Φάβα (ξηρή)": [["φάβα", "φάβα σαντορίνης", "φάβα κίτρινη"], 4.0, 1.5, 10],
  "Ρεβίθια βρασμένα": [["ρεβίθια κονσέρβα", "ρεβίθια", "ρεβύθια κονσέρβα"], 3.0, 1, 8],
  "Ελαιόλαδο": [["ελαιόλαδο extra virgin", "ελαιόλαδο", "λάδι ελαιόλαδο"], 9.0, 4, 20],
  "Ψωμί ολικής": [["ψωμί ολικής άλεσης", "ψωμί ολικής", "ψωμί του τοστ ολικής"], 3.5, 1.2, 9],
  "Πίτα ολικής": [["πίτα ολικής", "πίτες ολικής", "αραβική πίτα ολικής"], 0.4, 0.12, 1.2],
  "Μέλι": [["μέλι", "μέλι θυμαρίσιο", "μέλι ανθέων"], 12.0, 4, 30],
  "Καρύδια": [["καρύδια ψίχα", "καρύδια", "καρυδόψιχα"], 14.0, 5, 32],
  "Whey πρωτεΐνη": [["πρωτεΐνη whey", "whey protein", "πρωτεΐνη ορού γάλακτος"], 35.0, 12, 80],
  "Μπισκότο κανέλας": [["μπισκότα κανέλας", "μπισκότα κανέλα", "κουλουράκια κανέλας"], 8.0, 2.5, 20],
  "Τριμμένη φρυγανιά": [["φρυγανιά τριμμένη", "γαλέτα τριμμένη"], 4.0, 1.2, 10],
  "Φρυγανιά τριμμένη": [["φρυγανιά τριμμένη", "γαλέτα τριμμένη"], 4.0, 1.2, 10],
  "Ρίγανη & μουστάρδα": [["μουστάρδα", "μουστάρδα απαλή", "ρίγανη"], 8.0, 2, 20],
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
  const b=[...a].sort((x, y) => x - y);
  const m = Math.floor(b.length / 2);
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
}
// Carefully widened sanity bounds: Greek shelf prices vary a lot by brand/
// cut, and the old narrow bounds silently dropped real products (12/19 live).
// Outlier trimming around the median below keeps junk out.
function effBounds(lo, hi){ return [Math.round(lo*0.55*100)/100, Math.round(hi*1.75*100)/100]; }
function normTxt(t){ return String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""); }
const STOP=new Set(["φιλετο","απαχοσ","απαχη","light","στραγγιστο","κατεψυγμενεσ","κατεψυγμενοσ","κατεψυγμενα","κονσερβα","extra","virgin","ολικησ","ψιχα","νιφαδεσ","αλεσησ","τριμμενο","τριμμενη","φρεσκα","φρεσκο","σε","με","για","του","τησ"]);
function coreTokens(terms){
  const out=new Set();
  for(const t of terms) for(const w of normTxt(t).split(/[^a-zα-ω0-9%]+/))
    if(w.length>=4 && !STOP.has(w)) out.add(w.slice(0,Math.max(4,w.length-2)));
  return [...out];
}
// EUR-per-unit factor to EUR/kg (or EUR/L, EUR/piece); null = incompatible unit.
// Greek unit spellings (κιλό/λίτρο/τεμάχιο/γρ) were previously dropped.
function unitFactor(unit, perPiece){
  const u=normTxt(unit).trim();
  if(/τεμ|pcs|piece/.test(u)) return perPiece?1:null;
  if(perPiece) return u===""?1:null;
  if(u===""||/^(kg|κιλο|κιλα|kilo)/.test(u)||/^(l|lt|λιτρο|λιτρα|litre|liter)/.test(u)) return 1;
  if(/^(g|γρ|γραμ)/.test(u)||/^(ml|χλστ)/.test(u)) return 1000;
  return null;
}
function trimmedMedian(vals){
  if(!vals.length) return null;
  let v=vals;
  for(let i=0;i<2 && v.length>=4;i++){ const m=median(v);
    const t=v.filter(x=>x>=m/2.5 && x<=m*2.5); if(t.length>=3) v=t; else break; }
  return Math.round(median(v)*100)/100;
}

const RETAILER_NAMES = { sklavenitis:"Σκλαβενίτης", ab_vasilopoulos:"ΑΒ Βασιλόπουλος", lidl:"Lidl",
  my_market:"My Market", masoutis:"Μασούτης", kritikos:"Κρητικός", galaxias:"Γαλαξίας",
  market_in:"Market In", bazaar:"Bazaar", efresh:"e-fresh", thanopoulos:"Θανόπουλος",
  synka:"ΣΥΝ.ΚΑ", chalkiadakis:"Χαλκιαδάκης", ab:"ΑΒ Βασιλόπουλος" };
function retailerUnitPrices(prod, lo, hi, factor){
  const out = {};
  const lists = [prod.retailer_prices, prod.retailerPrices, prod.prices].filter(Array.isArray);
  for (const list of lists) for (const rp of list){
    if (!rp || typeof rp !== "object") continue;
    const id = String(rp.retailer || rp.retailer_id || rp.retailerId || rp.store || "").trim();
    if (!id) continue;
    // price_normalized/unit_price are EUR per product unit; plain `price` is
    // the package price, so only use it when no normalized field exists at all.
    let cand=[rp.price_normalized, rp.unit_price, rp.normalized_price];
    if(!cand.some(x=>typeof x==="number")) cand=[rp.price];
    for(const x of cand){ if(typeof x==="number"){ const v=x*(factor||1);
      if(v>=lo && v<=hi){ (out[id]=out[id]||[]).push(v); break; } } }
  }
  return out;
}
function collectProducts(products, ctx, acc){
  for(const p of (products||[])){
    if(!p || typeof p!=="object") continue;
    const key=String(p.id || p.name || p.title || "");
    const seenBefore=key && acc.seen.has(key); if(key) acc.seen.add(key);
    // Detail re-fetch of a seen product must still add retailer_prices that
    // search omitted; only its unit price is not double-counted below.
    const factor=unitFactor(p.unit, ctx.perPiece);
    if(factor===null) continue;
    const name=normTxt(p.name||p.title||"");
    const relevant=!name || ctx.tokens.some(t=>name.includes(t));
    const st=p.price_stats||{};
    const cand=[st.median_unit_price, st.avg_unit_price, st.average_unit_price, st.min_unit_price, st.max_unit_price];
    let got=false;
    for(const x of cand){ if(typeof x==="number"){ const v=x*factor;
      if(v>=ctx.lo && v<=ctx.hi){ if(!seenBefore){acc.vals.push(v); if(relevant)acc.relVals.push(v);} got=true; break; } } }
    const rp=retailerUnitPrices(p, ctx.lo, ctx.hi, factor);
    for(const [id,arr] of Object.entries(rp)){
      (acc.perRetailer[id]=acc.perRetailer[id]||[]).push(...arr);
      if(relevant)(acc.relPerRetailer[id]=acc.relPerRetailer[id]||[]).push(...arr);
      got=true;
    }
    if(got && p.id && acc.detailIds.length<6) acc.detailIds.push(p.id);
  }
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

// Live unit price (EUR/kg, EUR/l or EUR/piece), trying Greek synonyms in
// order until enough sane prices/retailers are found, or null. PosoKanei
// 403s datacenter IPs, so server-side this often returns null and the
// visitor's browser retries client-side with the same terms/bounds.
async function liveUnitPrice(terms, lo0, hi0, perPiece) {
  const [lo,hi]=effBounds(lo0,hi0);
  const cacheKey = new Request("https://greekprep-prices-cache.local/v2/" +
    encodeURIComponent(terms.join("|")) + (perPiece ? "?pc=1" : ""));
  let cache = null;
  try { cache = caches.default; const hit = await cache.match(cacheKey); if (hit) return await hit.json(); } catch (e) {}
  const ctx={lo,hi,perPiece,tokens:coreTokens(terms)};
  const acc={vals:[],relVals:[],perRetailer:{},relPerRetailer:{},seen:new Set(),detailIds:[]};
  let tried=0;
  for(const term of terms.slice(0,4)){
    tried++;
    try{
      const r=await fetch("https://api.posokanei.gov.gr/products/search",{method:"POST",headers:HEADERS,
        body:JSON.stringify({title:term,page:1,page_size:36})});
      if(!r.ok){ if(r.status===403||r.status===429) break; continue; }
      const data=await r.json();
      collectProducts(data.products,ctx,acc);
    }catch(e){ break; }
    const relRetailers=Object.keys(acc.relPerRetailer).length;
    if(acc.relVals.length>=6 && relRetailers>=3) break;
    if(tried>=1 && acc.relVals.length>=3 && relRetailers>=2) break;
  }
  // Search may omit retailer_prices; product detail has them. Up to 3 details.
  if(!Object.keys(acc.perRetailer).length && acc.detailIds.length){
    for(const id of acc.detailIds.slice(0,3)){
      try{
        const r=await fetch("https://api.posokanei.gov.gr/products/"+encodeURIComponent(id),{headers:HEADERS});
        if(!r.ok) continue;
        collectProducts([await r.json()],ctx,acc);
        if(Object.keys(acc.perRetailer).length) break;
      }catch(e){ break; }
    }
  }
  const useRel=acc.relVals.length>=2;
  const vals=useRel?acc.relVals:acc.vals;
  const perRetailer=(useRel && Object.keys(acc.relPerRetailer).length)?acc.relPerRetailer:acc.perRetailer;
  const retailers={};
  for(const [id,arr] of Object.entries(perRetailer)){ const m=trimmedMedian(arr); if(m!=null) retailers[id]=m; }
  const price=trimmedMedian(vals);
  if(price===null && !Object.keys(retailers).length) return null;
  const result={price,retailers,termsTried:tried,matched:vals.length};
  if(cache){ try{ await cache.put(cacheKey,new Response(JSON.stringify(result),
    {headers:{"Cache-Control":"public, max-age=21600","Content-Type":"application/json"}})); }catch(e){} }
  return result;
}

// Shared price cache in the existing KV namespace (prefix pkcache:).
// Cold origins (new users, test staging with separate localStorage) were
// starting from zero retailer coverage and getting rate-limited by
// PosoKanei before reaching half-list coverage. Successful live fetches
// (server-side, or production browsers uploading their client results)
// warm this cache; every origin reads it. No user data is stored, only
// validated public unit prices per known search term, 24h TTL.
function pkCacheKey(terms, perPiece){
  return "pkcache:v1:" + encodeURIComponent(terms.join("|")) + ":" + (perPiece ? "1" : "0");
}
async function pkCacheGet(kv, terms, perPiece, lo0, hi0){
  if (!kv) return null;
  try {
    const raw = await kv.get(pkCacheKey(terms, perPiece));
    if (!raw) return null;
    const e = JSON.parse(raw);
    if (!e || Date.now() - e.ts > 24*3600*1000) return null;
    // Re-validate on read too: a poisoned/legacy entry must not surface.
    const [lo, hi] = effBounds(lo0, hi0);
    const price = typeof e.price === "number" && e.price >= lo && e.price <= hi ? e.price : null;
    const retailers = {};
    if (e.retailers && typeof e.retailers === "object"){
      for (const [id, v] of Object.entries(e.retailers).slice(0, 20)){
        if (RETAILER_NAMES[id] && typeof v === "number" && v >= lo && v <= hi) retailers[id] = v;
      }
    }
    if (price === null && !Object.keys(retailers).length) return null;
    return { price, retailers, cached: true };
  } catch { return null; }
}
async function pkCacheSet(kv, terms, perPiece, price, retailers){
  if (!kv) return;
  try {
    await kv.put(pkCacheKey(terms, perPiece),
      JSON.stringify({ ts: Date.now(), price, retailers }),
      { expirationTtl: 86400 });
  } catch {}
}
function validateCacheEntry(entry){
  if (!entry || !Array.isArray(entry.terms)) return null;
  const m = Object.values(MAP).find(v => v[0].join("|") === entry.terms.join("|"));
  if (!m) return null;
  const [lo, hi] = effBounds(m[2], m[3]);
  const price = typeof entry.price === "number" && entry.price >= lo && entry.price <= hi
    ? Math.round(entry.price*100)/100 : null;
  const retailers = {};
  if (entry.retailers && typeof entry.retailers === "object"){
    for (const [id, v] of Object.entries(entry.retailers).slice(0, 20)){
      if (RETAILER_NAMES[id] && typeof v === "number" && v >= lo && v <= hi)
        retailers[id] = Math.round(v*100)/100;
    }
  }
  if (price === null && !Object.keys(retailers).length) return null;
  return { terms: m[0], perPiece: !!entry.perPiece, price, retailers };
}

export async function onRequestPost(context) {
  let body;
  try { body = await context.request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const kv = context.env && context.env.FEEDBACK;
  if (Array.isArray(body.cacheEntries)){
    let cached = 0;
    for (const entry of body.cacheEntries.slice(0, 48)){
      const v = validateCacheEntry(entry);
      if (v){ await pkCacheSet(kv, v.terms, v.perPiece, v.price, v.retailers); cached++; }
    }
    return Response.json({ ok: true, cached });
  }
  const items = Array.isArray(body.items) ? body.items.slice(0, 48) : [];
  if (!items.length) return Response.json({ error: "no items" }, { status: 400 });

  // One live lookup per distinct search term, in parallel; polite via edge cache.
  const jobs = new Map();
  for (const it of items) {
    const m = MAP[it.name];
    if (!m) continue;
    const perPiece = it.unit === "τεμ.";
    const key = m[0].join("|") + "|" + perPiece;
    if (!jobs.has(key)) jobs.set(key, async () => {
      const hit = await pkCacheGet(kv, m[0], perPiece, m[2], m[3]);
      if (hit) return hit;
      const liveRes = await liveUnitPrice(m[0], m[2], m[3], perPiece);
      if (liveRes) await pkCacheSet(kv, m[0], perPiece, liveRes.price, liveRes.retailers || {});
      return liveRes;
    });
  }
  const live = new Map();
  { // small concurrency pool: polite to a public service
    const entries=[...jobs.entries()]; let idx=0;
    await Promise.all(Array.from({length:Math.min(4,entries.length)}, async()=>{
      while(idx<entries.length){ const [k,fn]=entries[idx++]; live.set(k, await fn()); }
    }));
  }

  let total = 0, liveCount = 0;
  const byCat = {}, out = [];
  for (const it of items) {
    const m = MAP[it.name];
    const perPiece = it.unit === "τεμ.";
    const liveRes = m ? live.get(m[0].join("|") + "|" + perPiece) : null;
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
               q: m ? m[0][0] : null, qs: m ? m[0] : null,
               lo: m ? effBounds(m[2], m[3])[0] : null, hi: m ? effBounds(m[2], m[3])[1] : null,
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
