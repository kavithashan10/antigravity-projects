// Shared ground maths. Mirrors the Blender model exactly (metres; 1 scene unit = 10 m; depths drawn 1.5x).
export const GROUND = /* glsl */ `
uniform float uDig, uTrench, uFill, uLevel, uTime, uTable, uDark, uStorm, uFlow, uPlan;
uniform sampler2D tNoise;
#define IN_CORE 100.24
float drop(float d) {
  if (d <= 0.0) return 0.0;
  float a = d < 80.0 ? d * d / 160.0 : d - 40.0, e = d - 304.8;
  float b = e <= 0.0 ? 0.0 : (e < 80.0 ? e * e / 160.0 : e - 40.0);
  return min(152.4, (a - b) * 0.5);
}
float groundM(float d) { // metres, below the full lake is negative
  float z = -min(3.0, max(0.0, d) / 5.0) - uDig * drop(d - IN_CORE);
  if (d > 45.0 && d < 85.0) z -= 30.48 * uTrench * (1.0 - uFill) * clamp(min(d - 45.0, 85.0 - d) / 2.0, 0.0, 1.0);
  return z;
}
float toY(float m) { return (m < 0.0 ? m * 1.5 : m) * 0.1; }
float toM(float y) { return (y < 0.0 ? y / 1.5 : y) * 10.0; }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return texture2D(tNoise, (i + f + 0.5) / 256.0).r; }
`;
export const EARTH = /* glsl */ `
uniform sampler2D tSoil, tSand, tRock, tSilt, tFields;
vec3 c3(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
float det(sampler2D t, vec2 uv, float avg) { float a = dot(texture2D(t, uv).rgb, vec3(.21, .72, .07)), b = dot(texture2D(t, uv * 0.31 + 0.17).rgb, vec3(.21, .72, .07)); return clamp(mix(a, b, 0.4) / avg, 0.35, 1.9); }
// the ground under a typical South Indian lake, by depth
vec3 strata(float m, vec2 uv, float along) {
  float w = (vn(vec2(along * 0.12, 3.1)) - 0.5) * 7.0 + (vn(vec2(along * 0.5, 8.0)) - 0.5) * 2.0, z = -m + w * smoothstep(1.0, 14.0, -m);
  float dS = det(tSoil, uv * 0.11, SOIL_AVG), dA = det(tSand, uv * 0.13, SAND_AVG), dR = det(tSoil, uv * 0.055 + 0.4, 0.175) * 0.6 + det(tSilt, uv * 0.10, 0.072) * 0.4;
  vec3 top = c3(92., 68., 46.) * dS, clay = c3(196., 150., 101.) * mix(dA, 1.0, .35), lat = c3(166., 88., 60.) * dS, wea = c3(150., 136., 118.) * dR, gra = c3(98., 104., 108.) * dR;
  vec3 c = mix(top, clay, smoothstep(1.6, 3.2, z));
  c = mix(c, lat, smoothstep(19.0, 22.0, z)); c = mix(c, wea, smoothstep(54.0, 60.0, z)); c = mix(c, gra, smoothstep(98.0, 106.0, z));
  float rock = smoothstep(58.0, 104.0, z), cr = abs(vn(uv * vec2(0.22, 0.34) + vn(uv * 0.9) * 0.5) - 0.5), cr2 = abs(vn(uv.yx * vec2(0.5, 0.28) + 9.0 + vn(uv * 1.4) * 0.4) - 0.5);
  c *= 1.0 - rock * (0.42 * (1.0 - smoothstep(0.0, 0.022, cr)) + 0.28 * (1.0 - smoothstep(0.0, 0.016, cr2)));
  c *= 1.0 + rock * 0.30 * (vn(uv * 0.16 + 4.0) - 0.5);
  return c * (0.92 + 0.16 * vn(uv * vec2(0.35, 2.2)));
}
vec3 gravelC(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); vec2 o = vec2(h21(i + g), h21(i + g + 7.7)); float d = length(g + o * .8 + .1 - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 3.3); } else if (d < d2) d2 = d; }
  return mix(c3(52., 54., 54.), mix(c3(122., 126., 124.), c3(188., 178., 160.), id), smoothstep(0.02, 0.28, d2 - d1)); }
`.replace('SOIL_AVG', '0.175').replace('SAND_AVG', '0.209').replace('ROCK_AVG', '0.267');
