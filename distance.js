// Straight-line km from the kitchen area in delivery.json. The road is longer.
export function kmFrom(area, lat, lng) {
  const rad = Math.PI / 180,
    x = (lng - area.lng) * rad * Math.cos(((lat + area.lat) / 2) * rad),
    y = (lat - area.lat) * rad;
  return 6371 * Math.hypot(x, y);
}
