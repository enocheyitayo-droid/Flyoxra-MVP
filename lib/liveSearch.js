// lib/liveSearch.js — live web discovery of charter operators/vehicles.
// Providers (each optional, enabled by env var; all run in parallel and are merged):
//   SERPER_API_KEY                      → Google web results via serper.dev
//   GOOGLE_CSE_KEY + GOOGLE_CSE_ID      → Google Programmable Search JSON API
//   PERPLEXITY_API_KEY                  → Perplexity Sonar, structured listings

export const VEHICLE_TYPES = ["jet", "helicopter", "yacht", "ambulance"];

const QUERIES = {
  jet:        loc => [`private jet charter ${loc}`, `private jet for hire ${loc} operator fleet`],
  helicopter: loc => [`helicopter charter ${loc}`, `private helicopter hire ${loc} operator`],
  yacht:      loc => [`yacht charter ${loc}`, `luxury superyacht for rent ${loc}`],
  ambulance:  loc => [`air ambulance service ${loc}`, `medevac air ambulance charter ${loc}`],
};

const LABELS = { jet: "private jets", helicopter: "helicopters", yacht: "yachts", ambulance: "air ambulances" };

// Directories/social sites that rarely represent a bookable operator.
const BLOCKED = /(^|\.)(wikipedia\.org|youtube\.com|reddit\.com|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|pinterest\.com|quora\.com|linkedin\.com|tripadvisor\.[a-z.]+)$/i;

const TIMEOUT_MS = 12000;
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

const host = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

async function fetchJson(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!r.ok) throw new Error(`${host(url)} ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

const webItem = (type, source, { title, link, snippet }) => ({
  source, type, title, url: link, snippet: snippet || "", operator: host(link),
  model: null, location: null, capacity: null, price: null,
});

async function serper(type, loc) {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  const runs = QUERIES[type](loc).map(q => fetchJson("https://google.serper.dev/search", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q, num: 20 }),
  }));
  const out = [];
  for (const r of await Promise.allSettled(runs)) {
    if (r.status !== "fulfilled") continue;
    for (const p of r.value.places || []) if (p.website) out.push({ ...webItem(type, "google", { title: p.title, link: p.website, snippet: p.address }), location: p.address || null });
    for (const o of r.value.organic || []) out.push(webItem(type, "google", o));
  }
  return out;
}

async function googleCse(type, loc) {
  const key = process.env.GOOGLE_CSE_KEY, cx = process.env.GOOGLE_CSE_ID;
  if (!key || !cx) return [];
  const runs = QUERIES[type](loc).map(q =>
    fetchJson(`https://www.googleapis.com/customsearch/v1?key=${key}&cx=${cx}&num=10&q=${encodeURIComponent(q)}`));
  const out = [];
  for (const r of await Promise.allSettled(runs))
    if (r.status === "fulfilled") for (const i of r.value.items || []) out.push(webItem(type, "google", i));
  return out;
}

const PPLX_SCHEMA = {
  type: "object",
  properties: {
    listings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          operator: { type: "string" }, model: { type: "string" }, location: { type: "string" },
          capacity: { type: "string" }, price: { type: "string" }, url: { type: "string" }, summary: { type: "string" },
        },
        required: ["operator", "url"],
      },
    },
  },
  required: ["listings"],
};

async function perplexity(type, loc) {
  const key = process.env.PERPLEXITY_API_KEY;
  if (!key) return [];
  const data = await fetchJson("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.PERPLEXITY_MODEL || "sonar",
      messages: [
        { role: "system", content: "You find real, currently operating charter companies. Only include operators with an official website. Never invent URLs." },
        { role: "user", content: `List up to 15 charter operators offering ${LABELS[type]} ${loc === "worldwide" ? "worldwide" : `in or near ${loc}`}. For each give operator name, a specific ${type} model in their fleet if known, base location, passenger/patient capacity, any published price, official website URL, and a one-line summary.` },
      ],
      response_format: { type: "json_schema", json_schema: { schema: PPLX_SCHEMA } },
    }),
  });
  let parsed;
  try { parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}"); } catch { return []; }
  return (parsed.listings || []).filter(l => /^https?:\/\//.test(l.url || "")).map(l => ({
    source: "perplexity", type, title: l.operator, url: l.url, snippet: l.summary || "",
    operator: l.operator, model: l.model || null, location: l.location || null,
    capacity: l.capacity || null, price: l.price || null,
  }));
}

/** Search the web for operators/vehicles of `type` around `location`. */
export async function liveSearch({ type, location }) {
  if (!VEHICLE_TYPES.includes(type)) throw new Error(`Unknown vehicle type: ${type}`);
  const loc = (location || "").trim().slice(0, 80) || "worldwide";
  const cacheKey = `${type}|${loc.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const providers = { serper, googleCse, perplexity };
  const settled = await Promise.allSettled(Object.values(providers).map(fn => fn(type, loc)));
  const errors = [];
  const byHost = new Map();
  settled.forEach((r, i) => {
    if (r.status === "rejected") { errors.push(`${Object.keys(providers)[i]}: ${r.reason?.message || r.reason}`); return; }
    for (const item of r.value) {
      const h = host(item.url);
      if (!h || BLOCKED.test(h)) continue;
      const prev = byHost.get(h);
      // Prefer Perplexity's structured entry; otherwise fill gaps from the newer one.
      if (!prev) byHost.set(h, item);
      else byHost.set(h, item.source === "perplexity" ? { ...prev, ...item } : { ...item, ...prev });
    }
  });

  const configured = !!(process.env.SERPER_API_KEY || (process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_ID) || process.env.PERPLEXITY_API_KEY);
  const value = { type, location: loc, results: [...byHost.values()], configured, errors };
  if (value.results.length) cache.set(cacheKey, { at: Date.now(), value });
  return value;
}
