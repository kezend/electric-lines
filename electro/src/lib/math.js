// Pure math/color helpers. No DOM, no shared state.

export function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function lerpValue(a, b, t) {
  return a + (b - a) * t;
}

export function easeKeyframe(t, mode) {
  if (mode === "smooth") return t * t * (3 - 2 * t);
  if (mode === "snap") return t < 0.5 ? t * 0.35 : 0.65 + (t - 0.5) * 0.7;
  return t;
}

export function hexToRgb(hex) {
  const clean = String(hex || "#000000").replace("#", "");
  const value = Number.parseInt(
    clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean,
    16,
  );
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(a, b, t) {
  const ca = hexToRgb(a || "#000000");
  const cb = hexToRgb(b || "#000000");
  const toHex = (value) => Math.round(value).toString(16).padStart(2, "0");
  return `#${toHex(lerpValue(ca.r, cb.r, t))}${toHex(lerpValue(ca.g, cb.g, t))}${toHex(lerpValue(ca.b, cb.b, t))}`;
}

export function triangle01(phase) {
  return 1 - Math.abs(((phase * 2) % 2) - 1);
}

export function posterizeTime(time, fps) {
  if (!fps) return time;
  return Math.floor(time * fps) / fps;
}

export function smoothNoise(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function randomInt(min, max) {
  return Math.round(randomBetween(min, max));
}

export function randomChoice(values) {
  return values[Math.floor(Math.random() * values.length)];
}

const RANDOM_COLOR_PALETTES = [
  ["#0a0b09", "#70ff5f", "#f4e76b", "#2b2b28"],
  ["#08090a", "#42d2ff", "#ff2aa8", "#d7d1bf"],
  ["#101010", "#efede4", "#ff4d4d", "#6d7680"],
  ["#050507", "#f5bf48", "#65f0a1", "#2b3034"],
  ["#171915", "#5a82e8", "#f7f0de", "#262626"],
];

export function randomColor() {
  return randomChoice(RANDOM_COLOR_PALETTES);
}
