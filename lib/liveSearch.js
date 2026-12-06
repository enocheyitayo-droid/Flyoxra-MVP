// lib/liveSearch.js — live web discovery of charter operators/vehicles.
// Providers (each optional, enabled by env var; all run in parallel and are merged):
//   SERPER_API_KEY                      → Google web results via serper.dev
//   GOOGLE_CSE_KEY + GOOGLE_CSE_ID      → Google Programmable Search JSON API
//   Vercel AI Gateway (automatic on Vercel) → Perplexity Sonar web search, structured listings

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

// Perplexity Sonar runs through Vercel AI Gateway (uses the project's AI credits).
// On Vercel it authenticates automatically via OIDC; locally run `vercel env pull`
// or set AI_GATEWAY_API_KEY. PERPLEXITY_API_KEY, if set, calls Perplexity directly.
async function aiAuth() {
  if (process.env.PERPLEXITY_API_KEY)
    return { url: "https://api.perplexity.ai/chat/completions", token: process.env.PERPLEXITY_API_KEY, model: process.env.PERPLEXITY_MODEL || "sonar" };
  let token = process.env.AI_GATEWAY_API_KEY;
  if (!token) { try { token = await (await import("@vercel/oidc")).getVercelOidcToken(); } catch { token = process.env.VERCEL_OIDC_TOKEN; } }
  return token ? { url: "https://ai-gateway.vercel.sh/v1/chat/completions", token, model: "perplexity/sonar" } : null;
}

const parseListings = text => {
  try { return JSON.parse(text).listings || []; } catch {}
  const m = (text || "").match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]).listings || [] : []; } catch { return []; }
};

async function perplexity(type, loc, part) {
  const auth = await aiAuth();
  if (!auth) return [];
  const where = loc === "worldwide" ? "worldwide" : `in or near ${loc}`;
  const asks = [
    `List up to 15 charter operators offering ${LABELS[type]} ${where}.`,
    `List up to 15 specific ${LABELS[type]} currently available to charter ${where} (individual ${type === "yacht" ? "vessels" : "aircraft"}, from operators, brokers or marketplaces).`,
    `List up to 15 lesser-known, regional or independent ${LABELS[type]} providers, brokers and booking platforms serving ${where} and the surrounding region, including nearby cities and countries.`,
  ];
  const runs = asks.filter((_, i) => part == null || i === part).map(ask => fetchJson(auth.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: auth.model,
      max_tokens: 1800,
      messages: [
        { role: "system", content: "You search the web for real, currently operating charter companies. Only include entries with an official website URL you found. Never invent URLs. Reply with JSON only: {\"listings\":[{\"operator\",\"model\",\"location\",\"capacity\",\"price\",\"url\",\"summary\"}]}" },
        { role: "user", content: `${ask} For each give operator name, ${type} model if known, base location, passenger/patient capacity, any published price, official website URL, and a one-line summary.` },
      ],
      response_format: { type: "json_schema", json_schema: { name: "listings", schema: PPLX_SCHEMA } },
    }),
  }));
  const out = [];
  const settled = await Promise.allSettled(runs);
  if (settled.every(r => r.status === "rejected")) throw settled[0].reason;
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    // Every page Sonar searched is also a lead (widens coverage at no extra cost).
    for (const c of r.value.search_results || (r.value.citations || []).map(url => ({ url })))
      if (c?.url) out.push(webItem(type, "web", { title: c.title || host(c.url), link: c.url, snippet: c.snippet || "" }));
    for (const l of parseListings(r.value.choices?.[0]?.message?.content)) {
      if (!/^https?:\/\//.test(l.url || "")) continue;
      out.push({
        source: "perplexity", type, title: l.model ? `${l.operator} · ${l.model}` : l.operator, url: l.url, snippet: l.summary || "",
        operator: l.operator, model: l.model || null, location: l.location || null,
        capacity: l.capacity || null, price: l.price || null,
      });
    }
  }
  return out;
}

export const PARTS = 3; // parallel slices the client can request for progressive results

/** Search the web for operators/vehicles of `type` around `location`.
 *  `part` (0..PARTS-1) runs one slice only, so the UI can show results as each lands. */
export async function liveSearch({ type, location, part }) {
  part = part == null || part === "" ? null : Number(part);
  if (part != null && !(part >= 0 && part < PARTS)) throw new Error("Invalid part");
  if (!VEHICLE_TYPES.includes(type)) throw new Error(`Unknown vehicle type: ${type}`);
  const loc = (location || "").trim().slice(0, 80) || "worldwide";
  const cacheKey = `${type}|${loc.toLowerCase()}|${part ?? "all"}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const providers = part == null || part === 0 ? { serper, googleCse, perplexity } : { perplexity };
  const settled = await Promise.allSettled(Object.values(providers).map(fn => fn(type, loc, part)));
  const errors = [];
  const byHost = new Map();
  settled.forEach((r, i) => {
    if (r.status === "rejected") { errors.push(`${Object.keys(providers)[i]}: ${r.reason?.message || r.reason}`); return; }
    for (const item of r.value) {
      const h = host(item.url);
      if (!h || BLOCKED.test(h)) continue;
      const key = item.model ? `${h}|${item.model.toLowerCase()}` : h;
      const prev = byHost.get(key);
      // Prefer Perplexity's structured entry; otherwise fill gaps from the newer one.
      if (!prev) byHost.set(key, item);
      else byHost.set(key, item.source === "perplexity" ? { ...prev, ...item } : { ...item, ...prev });
    }
  });

  const configured = !!(process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY || process.env.SERPER_API_KEY || (process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_ID) || process.env.PERPLEXITY_API_KEY);
  const value = { type, location: loc, results: [...byHost.values()], configured, errors };
  if (value.results.length) cache.set(cacheKey, { at: Date.now(), value });
  return value;
}
