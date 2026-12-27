// The lake reservoir, in metres. One source of truth for the 3D model, the page copy and the numbers.
export const FT = 0.3048;
export const LAKE_AREA = 1e6;               // 1 km²
export const R0 = Math.sqrt(LAKE_AREA / Math.PI); // mean shore radius, 564 m
export const LAKE_DEPTH = 3;                // the lake today, about 10 ft
export const MARGIN = 45;                   // outer lake left as it is, about 150 ft
export const GRAVEL_W = 40;                 // recharge trench width
export const GRAVEL_D = 100 * FT;           // trench depth below the lake bed, 100 ft
export const SAND_W = 50 * FT;              // natural sand ring, 50 ft
export const CORE_D = 500 * FT;             // core depth below the lake bed, 500 ft
export const CORE_R = R0 - MARGIN - GRAVEL_W - SAND_W; // mean core radius at the rim
export const SLOPE = 2;                     // side slope 1 down : 2 along

// Smooth core side: a straight 1:2 slope with a rounded lip and toe. No steps.
export function coreDrop(d, depth = CORE_D) { // d = distance in from the rim, returns metres below the bed
  if (d <= 0 || depth <= 0) return 0;
  const run = depth * SLOPE, lip = Math.min(40, run * 0.2);
  const f = (x) => (x <= 0 ? 0 : x < 2 * lip ? (x * x) / (4 * lip) : x - lip);
  return Math.min(depth, (f(d) - f(d - run)) / SLOPE * (run / run));
}
export function volumes(depth = CORE_D) {
  let core = 0, lake = 0; const dr = 0.25;
  for (let r = dr / 2; r < R0; r += dr) {
    lake += 2 * Math.PI * r * dr * Math.min(LAKE_DEPTH, (R0 - r) / 6);
    core += 2 * Math.PI * r * dr * coreDrop(CORE_R - r, depth);
  }
  return { core, lake, total: core + lake };
}
