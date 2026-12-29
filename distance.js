// Straight-line km from the kitchen area in delivery.json. The road is longer.
// maxKm of 1000 or more, or none, means no distance limit
export const readArea = async (r) => {
  if (!r.ok) return null;
  const area = await r.json();
  if (!(area.maxKm < 1000)) area.maxKm = null;
  return area;
};
export function kmFrom(area, lat, lng) {
  const rad = Math.PI / 180,
    x = (lng - area.lng) * rad * Math.cos(((lat + area.lat) / 2) * rad),
    y = (lat - area.lat) * rad;
  return 6371 * Math.hypot(x, y);
}
