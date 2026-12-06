// components/LiveListings.jsx — live web-sourced operators for one vehicle type.
import { useEffect, useState } from "react";

const TITLES = {
  jet: "Private Jet Operators Worldwide",
  helicopter: "Helicopter Charter Operators",
  yacht: "Yacht Charters Across the Web",
  ambulance: "Air Ambulance Providers",
};

export default function LiveListings({ type, defaultLocation = "" }) {
  const [location, setLocation] = useState(defaultLocation);
  const [query, setQuery] = useState(defaultLocation);
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let alive = true;
    setState(s => ({ ...s, loading: true, error: null }));
    fetch(`/api/live-search?type=${type}&location=${encodeURIComponent(query)}`)
      .then(r => r.json())
      .then(data => alive && setState({ loading: false, data, error: data.error || null }))
      .catch(e => alive && setState({ loading: false, data: null, error: e.message }));
    return () => { alive = false; };
  }, [type, query]);

  const results = state.data?.results || [];

  return (
    <section className="max-w-7xl mx-auto px-6 py-16 text-white">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-[#e9c176] mb-2">Live search</p>
          <h2 className="text-3xl font-serif">{TITLES[type]}</h2>
          <p className="text-sm text-slate-400 mt-2">Found across Google and the open web. Availability and pricing are confirmed by the operator.</p>
        </div>
        <form onSubmit={e => { e.preventDefault(); setQuery(location); }} className="flex gap-2">
          <input value={location} onChange={e => setLocation(e.target.value)} placeholder="City, airport or region"
            className="bg-white/5 border border-white/10 rounded-full px-5 py-2 text-sm outline-none focus:border-[#e9c176]" />
          <button className="rounded-full bg-[#e9c176] px-5 py-2 text-xs font-semibold uppercase tracking-widest text-slate-950">Search</button>
        </form>
      </div>

      {state.loading && <p className="text-slate-400 text-sm">Searching the web…</p>}
      {!state.loading && state.error && <p className="text-red-400 text-sm">Live search failed: {state.error}</p>}
      {!state.loading && state.data && !state.data.configured && (
        <p className="text-slate-400 text-sm">Live search runs on Vercel (AI Gateway). Locally, run `vercel env pull` first.</p>
      )}
      {!state.loading && state.data?.configured && !results.length && !state.error && (
        <p className="text-slate-400 text-sm">No operators found{query ? ` near ${query}` : ""}. Try a broader location.</p>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {results.map(r => (
          <a key={r.url + (r.model || "")} href={r.url} target="_blank" rel="noopener noreferrer nofollow"
            className="block rounded-2xl border border-white/10 bg-white/[0.03] p-6 hover:border-[#e9c176]/60 transition">
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#e9c176]">{r.source === "perplexity" ? "AI verified" : r.source === "google" ? "Google" : "Web"}</span>
              <span className="text-[10px] text-slate-500 truncate">{r.operator}</span>
            </div>
            <h3 className="font-serif text-lg leading-snug mb-2 line-clamp-2">{r.title}</h3>
            {r.model && <p className="text-sm text-slate-300">{r.model}</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400 mt-2">
              {r.location && <span>{r.location}</span>}
              {r.capacity && <span>{r.capacity} pax</span>}
              {r.price && <span>{r.price}</span>}
            </div>
            {r.snippet && <p className="text-xs text-slate-500 mt-3 line-clamp-3">{r.snippet}</p>}
          </a>
        ))}
      </div>
    </section>
  );
}
