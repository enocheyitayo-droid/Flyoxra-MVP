// GET /api/search?category=air&vehicle_type=jet&passengers=4&booking_type=scheduled[&live=1&location=Dubai]
import { searchFleet } from "../../lib/data";
import { liveSearch, VEHICLE_TYPES } from "../../lib/liveSearch";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  const { category="air", vehicle_type, passengers=1, booking_type, live, location } = req.query;
  const results = searchFleet({ category, vehicle_type, passengers }).map(v => ({
    ...v,
    availability_hours: booking_type === "immediate" ? Math.floor(Math.random() * 3) + 1 : null,
  }));
  let web = [];
  if (live === "1" && VEHICLE_TYPES.includes(vehicle_type)) {
    try { web = (await liveSearch({ type: vehicle_type, location })).results; } catch { web = []; }
  }
  return res.status(200).json({ results, count: results.length, web, web_count: web.length });
}
