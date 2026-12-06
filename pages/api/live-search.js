// GET /api/live-search?type=jet|helicopter|yacht|ambulance&location=Dubai
import { liveSearch, VEHICLE_TYPES } from "../../lib/liveSearch";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  const { type = "jet", location = "", part } = req.query;
  if (!VEHICLE_TYPES.includes(type)) return res.status(400).json({ error: `type must be one of ${VEHICLE_TYPES.join(", ")}` });
  try {
    const data = await liveSearch({ type, location, part });
    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
    return res.status(200).json({ ...data, count: data.results.length });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
