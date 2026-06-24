// Track-profile module: per-file fingerprint, ID3 metadata extraction,
// auto-generation of a deterministic visual profile in the mono/kinetic
// impulse style.
//
// Saved profiles live in localStorage keyed by file fingerprint, so loading
// the same track again restores its visual identity automatically.

const PROFILE_STORAGE_KEY = "electro.trackProfiles.v1";

// ---------- Fingerprint ----------

// Hash a portion of the file's bytes via SubtleCrypto (sha-1, 40 hex chars).
// Falls back to a rolling FNV-1a hash if crypto.subtle is unavailable.
export async function fingerprintFile(file, { sampleBytes = 256 * 1024 } = {}) {
  if (!file) return null;
  // Read a deterministic slice: first N bytes + N bytes from the middle +
  // last N bytes. This is stable across re-encodes far less than full-file
  // hash, but discriminates trivially different files quickly.
  const chunkSize = Math.min(sampleBytes, Math.floor(file.size / 3) || file.size);
  const chunks = [];
  if (file.size <= sampleBytes * 3) {
    chunks.push(await file.arrayBuffer());
  } else {
    chunks.push(await file.slice(0, chunkSize).arrayBuffer());
    const mid = Math.max(0, Math.floor(file.size / 2 - chunkSize / 2));
    chunks.push(await file.slice(mid, mid + chunkSize).arrayBuffer());
    chunks.push(await file.slice(file.size - chunkSize).arrayBuffer());
  }
  const merged = new Uint8Array(chunks.reduce((s, c) => s + c.byteLength, 0));
  let offset = 0;
  chunks.forEach((c) => {
    merged.set(new Uint8Array(c), offset);
    offset += c.byteLength;
  });

  if (window.crypto && window.crypto.subtle) {
    try {
      const buf = await window.crypto.subtle.digest("SHA-1", merged);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch (e) {
      // Fall through to manual hash
    }
  }
  // FNV-1a 32-bit (returned as 8 hex chars, padded with size for length)
  let hash = 0x811c9dc5;
  for (let i = 0; i < merged.length; i += 1) {
    hash ^= merged[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0") + file.size.toString(16).padStart(8, "0");
}

// ---------- ID3v2 parsing (minimal) ----------

function decodeId3Text(bytes, encoding) {
  if (encoding === 0) {
    // ISO-8859-1
    let s = "";
    for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
    return s;
  }
  if (encoding === 1 || encoding === 2) {
    // UTF-16 with or without BOM
    try {
      return new TextDecoder("utf-16").decode(bytes);
    } catch (e) {
      return "";
    }
  }
  if (encoding === 3) {
    // UTF-8
    try {
      return new TextDecoder("utf-8").decode(bytes);
    } catch (e) {
      return "";
    }
  }
  return "";
}

export async function readId3Tags(file) {
  if (!file) return null;
  const headerBuf = await file.slice(0, 10).arrayBuffer();
  const header = new Uint8Array(headerBuf);
  // "ID3" magic
  if (header[0] !== 0x49 || header[1] !== 0x44 || header[2] !== 0x33) return null;
  const major = header[3];
  if (major !== 3 && major !== 4) return null; // only handle ID3v2.3 / v2.4
  // Synchsafe size
  const size = ((header[6] & 0x7f) << 21) | ((header[7] & 0x7f) << 14) | ((header[8] & 0x7f) << 7) | (header[9] & 0x7f);
  if (size <= 0 || size > 1024 * 1024) return null;
  const bodyBuf = await file.slice(10, 10 + size).arrayBuffer();
  const body = new Uint8Array(bodyBuf);
  let i = 0;
  const out = { title: "", artist: "", album: "", year: "" };
  while (i + 10 <= body.length) {
    const id = String.fromCharCode(body[i], body[i + 1], body[i + 2], body[i + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const frameSize = major === 4
      ? ((body[i + 4] & 0x7f) << 21) | ((body[i + 5] & 0x7f) << 14) | ((body[i + 6] & 0x7f) << 7) | (body[i + 7] & 0x7f)
      : (body[i + 4] << 24) | (body[i + 5] << 16) | (body[i + 6] << 8) | body[i + 7];
    if (frameSize <= 0 || frameSize > body.length - i - 10) break;
    const dataStart = i + 10;
    const data = body.subarray(dataStart, dataStart + frameSize);
    // Text frames start with encoding byte
    const text = data.length > 1 ? decodeId3Text(data.subarray(1), data[0]) : "";
    const clean = text.replace(/\0+$/g, "").trim();
    if (id === "TIT2") out.title = clean;
    else if (id === "TPE1") out.artist = clean;
    else if (id === "TALB") out.album = clean;
    else if (id === "TYER" || id === "TDRC") out.year = clean;
    i = dataStart + frameSize;
  }
  return out;
}

// ---------- Seeded RNG ----------

function hashToSeed(hex) {
  if (!hex) return 1;
  let h = 0;
  for (let i = 0; i < hex.length; i += 1) {
    h = (Math.imul(31, h) + hex.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let state = (seed || 1) >>> 0;
  return () => {
    // xorshift32
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0xffffffff);
  };
}

// ---------- Auto-profile in mono / kinetic impulse style ----------

// Palettes intentionally mono / high-contrast — matches the visual identity
// of the existing monoImpulseSeeds and kineticImpulseSeeds preset families.
const MONO_PALETTES = [
  // [fill, mesh, shadow, background]
  ["#0a0b09", "#efede4", "#5d5d59", "#efede4"], // black on cream
  ["#efede4", "#0a0b09", "#5d5d59", "#0a0b09"], // cream on black
  ["#101010", "#65f0a1", "#171717", "#efede4"], // electric green
  ["#0a0b09", "#ff2aa8", "#5d5d59", "#efede4"], // mono + magenta accent
  ["#0a0b09", "#7ad7ff", "#262626", "#efede4"], // mono + cyan accent
  ["#efede4", "#101010", "#65f0a1", "#101010"], // inverted electric
  ["#0a0b09", "#f3dd58", "#5d5d59", "#efede4"], // mono + amber
  ["#101010", "#cfff31", "#1a4a22", "#efede4"], // electric lime
];

const KINETIC_PALETTES = [
  ["#0a0b09", "#ff2aa8", "#5a82e8", "#efede4"],
  ["#101010", "#65f0a1", "#ff73cf", "#171717"],
  ["#0a0b09", "#cfff31", "#7ad7ff", "#101010"],
  ["#efede4", "#ff42b8", "#0a0b09", "#262626"],
  ["#101010", "#42d2ff", "#f5bf48", "#efede4"],
];

const MONO_TEXT_TOOLS = ["upper", "spaced", "stack"];
const FONT_FAMILIES = [
  "Arial Black", "Impact", "Helvetica Neue", "Trebuchet MS", "Courier New",
];

// Choose a profile based on track spectral fingerprint AND deterministic seed.
// spectrum: { bass, mid, treble, level, centroid, stereo } averaged over the
// first few seconds of playback.  If not provided, defaults to mid-balanced.
// options.forceFamily: "mono" | "kinetic" — override automatic family choice
// and exaggerate the look (used by A↔B pair generation for max contrast).
export function generateProfile(seed, spectrum = {}, options = {}) {
  const rng = makeRng(seed);
  const s = {
    bass: spectrum.bass ?? 0.5,
    mid: spectrum.mid ?? 0.5,
    treble: spectrum.treble ?? 0.5,
    centroid: spectrum.centroid ?? 0.4,
    stereo: spectrum.stereo ?? 0.3,
    level: spectrum.level ?? 0.5,
  };

  // Family choice — either forced by caller (A↔B pair) or auto from spectrum.
  let useKinetic;
  if (options.forceFamily === "mono") useKinetic = false;
  else if (options.forceFamily === "kinetic") useKinetic = true;
  else {
    const kineticBias = clamp(s.centroid * 1.3 + (s.treble - 0.3) * 0.4 - (s.bass - 0.4) * 0.5, 0, 1);
    useKinetic = rng() < kineticBias;
  }
  // Extreme flag: pump up the difference between mono and kinetic when
  // called from generateProfilePair, so the morph between A and B is dramatic.
  const extreme = Boolean(options.extreme);

  const palettes = useKinetic ? KINETIC_PALETTES : MONO_PALETTES;
  const palette = palettes[Math.floor(rng() * palettes.length)];

  // Family flag controls which seed series we visually echo.
  const family = useKinetic ? "kinetic" : "mono";

  // Warp parameters in the spirit of monoImpulseSeeds / kineticImpulseSeeds:
  // strong but readable, with one or two dominant motions.
  const dominant = pickOne(rng, ["wave", "twist", "shear", "arc", "spin", "ripple"]);
  // Amplification factor applied to warp values in extreme mode.
  const amp = extreme ? (useKinetic ? 1.65 : 0.45) : 1;
  const profile = {
    family,
    palette,
    fontFamily: FONT_FAMILIES[Math.floor(rng() * FONT_FAMILIES.length)],
    fontWeight: 800 + Math.floor(rng() * 3) * 50,
    tracking: -10 + Math.floor(rng() * 18),
    italic: rng() > 0.85 ? Math.floor(rng() * 10) : 0,
    textTool: useKinetic ? null : (rng() > 0.5 ? pickOne(rng, MONO_TEXT_TOOLS) : null),
    values: {
      wave: Math.round((dominant === "wave" ? signed(rng, 35, 70) : signed(rng, 0, 22)) * amp),
      frequency: 2 + rng() * 4,
      twist: Math.round((dominant === "twist" ? signed(rng, 50, 90) : signed(rng, 0, 30)) * amp),
      shear: Math.round((dominant === "shear" ? signed(rng, 50, 100) : signed(rng, -30, 30)) * amp),
      pinch: Math.round(signed(rng, -25, 25) * amp),
      jitter: extreme && useKinetic ? 35 + Math.floor(rng() * 30)
            : extreme && !useKinetic ? Math.floor(rng() * 4)
            : (useKinetic ? 12 + Math.floor(rng() * 24) : 6 + Math.floor(rng() * 16)),
      depth: Math.round((18 + Math.floor(rng() * 60) + Math.floor(s.bass * 40)) * (extreme ? (useKinetic ? 1.6 : 0.35) : 1)),
      arc: Math.round((dominant === "arc" ? signed(rng, 40, 90) : signed(rng, 0, 30)) * amp),
      bulge: Math.round(signed(rng, -20, 20) * amp),
      perspective: Math.round(signed(rng, -30, 30) * amp),
      slice: extreme && useKinetic ? signed(rng, 60, 110)
           : extreme && !useKinetic ? 0
           : (useKinetic ? signed(rng, 20, 70) : signed(rng, 0, 22)),
      spin: Math.round((dominant === "spin" ? signed(rng, 20, 60) : signed(rng, 0, 18)) * amp),
      ripple: Math.round((dominant === "ripple" ? signed(rng, 30, 70) : 0) * amp),
      blockShift: extreme && useKinetic ? signed(rng, 60, 130)
                : extreme && !useKinetic ? 0
                : (useKinetic ? signed(rng, 0, 60) : 0),
      fisheye: Math.round(signed(rng, -20, 30) * amp),
    },
    fx: {
      fillMode: extreme && !useKinetic ? "solid"
              : extreme && useKinetic ? pickOne(rng, ["stripes", "scan", "dots"])
              : (useKinetic ? pickOne(rng, ["solid", "stripes", "scan"]) : pickOne(rng, ["solid", "dotbody"])),
      strokeMode: extreme && !useKinetic ? "solid" : pickOne(rng, ["solid", "double", "broken"]),
      strokeWidth: extreme && !useKinetic ? 0 : (rng() > 0.6 ? Math.floor(rng() * 8) : 0),
      textureMode: extreme && !useKinetic ? "none"
                 : extreme && useKinetic ? pickOne(rng, ["halftone", "dither", "noise", "barcode"])
                 : (useKinetic ? pickOne(rng, ["halftone", "dither", "noise"]) : pickOne(rng, ["none", "toner", "dither"])),
      textureAmount: extreme && !useKinetic ? 0 : 20 + Math.floor(rng() * 60),
      filterMode: extreme && !useKinetic ? "none"
                : extreme && useKinetic ? pickOne(rng, ["chromatic", "lcd", "crt"])
                : (useKinetic ? pickOne(rng, ["none", "chromatic", "lcd"]) : pickOne(rng, ["none", "xerox", "thermal"])),
      filterAmount: extreme && !useKinetic ? 0
                  : extreme && useKinetic ? 60 + Math.floor(rng() * 60)
                  : (rng() > 0.5 ? 20 + Math.floor(rng() * 60) : 0),
      glow: extreme && useKinetic ? 40 + Math.floor(rng() * 40) : (useKinetic ? Math.floor(rng() * 30) : 0),
    },
    impulse: {
      impulseMode: extreme && !useKinetic ? "off"
                 : extreme && useKinetic ? "full"
                 : (family === "mono" ? "mono" : pickOne(rng, ["field", "contour", "full"])),
      impulseField: extreme && !useKinetic ? 0 : 30 + Math.floor(rng() * 60),
      impulseBit: extreme && !useKinetic ? 0
                : extreme && useKinetic ? 30 + Math.floor(rng() * 40)
                : (family === "mono" ? 50 + Math.floor(rng() * 40) : Math.floor(rng() * 30)),
      impulseSparks: extreme && !useKinetic ? 0
                   : extreme && useKinetic ? 60 + Math.floor(rng() * 50)
                   : (useKinetic ? 30 + Math.floor(rng() * 50) : Math.floor(rng() * 20)),
      impulseReadability: 60 + Math.floor(rng() * 30),
    },
    layout: {
      layoutMode: rng() > 0.7 ? pickOne(rng, ["tag", "browser", "pcb", "security"]) : "free",
      layoutTilt: signed(rng, -8, 8),
      layoutInset: 14 + Math.floor(rng() * 18),
    },
    motion: {
      motionPreset: extreme && useKinetic
        ? pickOne(rng, ["glitch", "discharge", "impulsejump"])
        : extreme && !useKinetic
        ? pickOne(rng, ["drift", "hum"])
        : useKinetic
        ? pickOne(rng, ["glitch", "discharge", "impulsejump", "scan", "current"])
        : pickOne(rng, ["pulse", "hum", "phase", "drift"]),
      motionAmount: 50 + Math.floor(rng() * 40),
      motionWave: 40 + Math.floor(rng() * 60),
      motionTwist: 30 + Math.floor(rng() * 50),
      motionDrift: 40 + Math.floor(rng() * 80),
      motionEcho: extreme && useKinetic ? 3 + Math.floor(rng() * 3) : Math.floor(rng() * 4),
    },
  };
  return profile;
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function pickOne(rng, list) { return list[Math.floor(rng() * list.length)]; }
function signed(rng, lo, hi) {
  const sign = rng() > 0.5 ? 1 : -1;
  return Math.round(sign * (lo + rng() * (hi - lo)));
}

// ---------- Storage ----------

export function loadProfiles() {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export function saveProfile(fingerprint, payload) {
  if (!fingerprint) return;
  const all = loadProfiles();
  all[fingerprint] = { ...payload, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn("track profile save failed", e);
  }
}

export function deleteProfile(fingerprint) {
  if (!fingerprint) return;
  const all = loadProfiles();
  delete all[fingerprint];
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {}
}

export function getProfile(fingerprint) {
  if (!fingerprint) return null;
  return loadProfiles()[fingerprint] || null;
}

export { hashToSeed, makeRng };
