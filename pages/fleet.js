import { useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { FLEET, OPERATORS } from "../lib/data";
import LiveListings from "../components/LiveListings";

const PRIVATE_JETS = FLEET.filter(v => v.type === "jet");

const JET_CATEGORIES = {
  light: PRIVATE_JETS.filter(v => v.passenger_capacity <= 8),
  mid: PRIVATE_JETS.filter(v => v.passenger_capacity > 8 && v.passenger_capacity <= 14),
  heavy: PRIVATE_JETS.filter(v => v.passenger_capacity > 14)
};

export default function FleetPage() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState("all");
  
  const displayedJets = activeCategory === "all" ? PRIVATE_JETS : JET_CATEGORIES[activeCategory];

  const handleBooking = (jetId) => {
    router.push(`/checkout?vehicle_id=${jetId}`);
  };

  const fmt = (num) => {
    if (typeof num !== 'number') return '€0';
    return '€' + Math.round(num).toLocaleString('en-US');
  };

  return (
    <div className="bg-[#0b1326] text-white min-h-screen">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-[#0b1326]/95 backdrop-blur-md border-b border-[#e9c176]/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/">
            <div className="text-2xl font-serif tracking-widest text-[#e9c176]">AERIS</div>
          </Link>
          <div className="flex gap-8">
            <Link href="/fleet" className="text-[#e9c176] font-serif italic text-sm">Fleet</Link>
            <Link href="/" className="text-gray-400 hover:text-[#e9c176] text-sm transition-colors">Home</Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="pt-32 pb-16 px-6 bg-gradient-to-b from-[#1a2747] to-[#0b1326]">
        <div className="max-w-7xl mx-auto">
          <p className="text-[#e9c176] text-sm tracking-widest uppercase mb-4">Curated Selection</p>
          <h1 className="text-5xl md:text-6xl font-light mb-6 font-serif">
            The Global <i className="text-[#e9c176] not-italic font-serif">Reserve</i>
          </h1>
          <p className="text-gray-300 text-lg max-w-2xl font-light">
            A bespoke collection of ultra-long-range heavy jets, prepared for immediate deployment to your desired coordinates.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 flex gap-8">
        {/* Sidebar Filter */}
        <aside className="hidden md:block w-64 py-12">
          <h3 className="text-[#e9c176] text-lg font-serif mb-6">Filter Fleet</h3>
          <div className="space-y-2">
            <button
              onClick={() => setActiveCategory("all")}
              className={`block w-full text-left px-4 py-3 rounded text-sm tracking-wide transition-all ${
                activeCategory === "all"
                  ? "bg-[#e9c176]/10 text-[#e9c176] border-l-2 border-[#e9c176]"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              All Aircraft
            </button>
            <button
              onClick={() => setActiveCategory("light")}
              className={`block w-full text-left px-4 py-3 rounded text-sm tracking-wide transition-all ${
                activeCategory === "light"
                  ? "bg-[#e9c176]/10 text-[#e9c176] border-l-2 border-[#e9c176]"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Light Jets
            </button>
            <button
              onClick={() => setActiveCategory("mid")}
              className={`block w-full text-left px-4 py-3 rounded text-sm tracking-wide transition-all ${
                activeCategory === "mid"
                  ? "bg-[#e9c176]/10 text-[#e9c176] border-l-2 border-[#e9c176]"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Midsize Jets
            </button>
            <button
              onClick={() => setActiveCategory("heavy")}
              className={`block w-full text-left px-4 py-3 rounded text-sm tracking-wide transition-all ${
                activeCategory === "heavy"
                  ? "bg-[#e9c176]/10 text-[#e9c176] border-l-2 border-[#e9c176]"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Heavy Jets
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 py-12">
          {/* Category Tabs */}
          <div className="md:hidden mb-8 flex gap-3 overflow-x-auto pb-4">
            <button
              onClick={() => setActiveCategory("all")}
              className={`px-6 py-2 rounded-full whitespace-nowrap text-sm transition-all ${
                activeCategory === "all"
                  ? "bg-[#e9c176]/20 text-[#e9c176] border border-[#e9c176]/50"
                  : "bg-[#1a2747] text-gray-400 border border-gray-700"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveCategory("light")}
              className={`px-6 py-2 rounded-full whitespace-nowrap text-sm transition-all ${
                activeCategory === "light"
                  ? "bg-[#e9c176]/20 text-[#e9c176] border border-[#e9c176]/50"
                  : "bg-[#1a2747] text-gray-400 border border-gray-700"
              }`}
            >
              Light
            </button>
            <button
              onClick={() => setActiveCategory("mid")}
              className={`px-6 py-2 rounded-full whitespace-nowrap text-sm transition-all ${
                activeCategory === "mid"
                  ? "bg-[#e9c176]/20 text-[#e9c176] border border-[#e9c176]/50"
                  : "bg-[#1a2747] text-gray-400 border border-gray-700"
              }`}
            >
              Midsize
            </button>
            <button
              onClick={() => setActiveCategory("heavy")}
              className={`px-6 py-2 rounded-full whitespace-nowrap text-sm transition-all ${
                activeCategory === "heavy"
                  ? "bg-[#e9c176]/20 text-[#e9c176] border border-[#e9c176]/50"
                  : "bg-[#1a2747] text-gray-400 border border-gray-700"
              }`}
            >
              Heavy
            </button>
          </div>

          <div className="flex justify-between items-end mb-8">
            <h2 className="text-3xl font-serif font-light">Available Aircraft</h2>
            <p className="text-gray-500 text-sm tracking-widest uppercase">{displayedJets.length} Results</p>
          </div>

          {/* Aircraft Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-16">
            {displayedJets.map((jet) => (
              <div
                key={jet.id}
                className="bg-[#1a2747] border border-[#e9c176]/20 rounded-lg overflow-hidden hover:border-[#e9c176]/50 transition-all group"
              >
                <div className="relative overflow-hidden h-48 bg-gray-900">
                  <img
                    src={jet.image_url}
                    alt={jet.model}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute top-4 right-4 bg-[#0b1326]/80 backdrop-blur px-3 py-1 rounded border border-[#e9c176]/30">
                    <span className="text-[#e9c176] text-xs tracking-widest uppercase">
                      {jet.passenger_capacity <= 8 ? "Light" : jet.passenger_capacity <= 14 ? "Midsize" : "Heavy"} Jet
                    </span>
                  </div>
                </div>
                <div className="p-6 flex flex-col h-full">
                  <div className="mb-6">
                    <h3 className="text-2xl font-serif mb-1">{jet.model}</h3>
                    <p className="text-gray-500 text-xs tracking-widest uppercase">Tail No. {jet.id.toUpperCase()}</p>
                  </div>

                  <div className="flex justify-between items-end mb-6">
                    <div className="grid grid-cols-3 gap-4 flex-1">
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Capacity</p>
                        <p className="text-lg font-semibold">{jet.passenger_capacity}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Speed</p>
                        <p className="text-lg font-semibold">{jet.speed || "Mach 0.85"}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wide mb-1">Range</p>
                        <p className="text-lg font-semibold">{jet.range || "7500 nm"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-serif text-[#e9c176]">{fmt(jet.price_per_hour)}</p>
                      <p className="text-gray-500 text-xs uppercase tracking-widest">/ Hour</p>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-auto">
                    <button className="flex-1 px-4 py-3 border border-[#e9c176]/30 text-[#e9c176] rounded hover:bg-[#e9c176]/5 transition-colors text-sm tracking-wide uppercase">
                      Details
                    </button>
                    <button
                      onClick={() => handleBooking(jet.id)}
                      className="flex-1 px-4 py-3 bg-[#e9c176] text-[#0b1326] rounded font-semibold hover:bg-[#f5d88e] transition-colors text-sm tracking-wide uppercase"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <LiveListings type="jet" />

      {/* Footer */}
      <footer className="border-t border-[#e9c176]/10 py-12 px-6 bg-[#0b1326]">
        <div className="max-w-7xl mx-auto text-center text-gray-500 text-sm">
          <p>© 2024 AERIS. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
