// Markdown-like parser for "Block mode" text input.
// Pure: no DOM, no globals. Returns a flat array of segments
// that the renderer walks line by line.
//
// Supported syntax (intentionally tiny):
//
//   # Title          -> { kind: "h1", text: "Title" }
//   ## Subhead       -> { kind: "h2", text: "Subhead" }
//   ### Caption      -> { kind: "h3", text: "Caption" }
//   ---              -> { kind: "rule" }
//   plain line       -> { kind: "body", text: "plain line" }
//   (empty line)     -> { kind: "break" }
//
// Inline modifiers, applied per-run inside a line:
//
//   {hl=cyan}text{/}     -> highlight color name or hex
//   {color=#ff2aa8}text{/} -> explicit text color
//   {big}text{/}         -> oversized
//   {small}text{/}       -> reduced
//   {b}text{/}           -> bold (weight 900)
//   {i}text{/}           -> italic
//
// Each segment carries:
//   kind:      "h1" | "h2" | "h3" | "body" | "break" | "rule"
//   runs:      array of { text, color?, highlight?, scale?, weight?, italic? }
//   raw:       original line (for debugging)

const KIND_DEFAULTS = {
  h1: { sizeScale: 1.0, weight: 900 },
  h2: { sizeScale: 0.58, weight: 800 },
  h3: { sizeScale: 0.34, weight: 700 },
  body: { sizeScale: 0.22, weight: 500 },
};

const HIGHLIGHT_NAMES = {
  cyan: "#7ad7ff",
  yellow: "#f3dd58",
  green: "#65f0a1",
  pink: "#ff73cf",
  magenta: "#ff2aa8",
  red: "#ff4d4d",
  blue: "#5a82e8",
  amber: "#f5bf48",
  grey: "#d6d2c4",
  gray: "#d6d2c4",
  white: "#efede4",
  black: "#0a0b09",
};

export function resolveHighlight(name) {
  if (!name) return null;
  if (name.startsWith("#")) return name;
  return HIGHLIGHT_NAMES[name.toLowerCase()] || null;
}

const TAG_SOURCE = "\\{(hl|color|big|small|b|i)(?:=([^}]+))?\\}([\\s\\S]*?)\\{\\/\\}";

function decorateRun(run, tag, arg) {
  const out = { ...run };
  if (tag === "hl") {
    const color = resolveHighlight(arg || "yellow");
    if (color) out.highlight = color;
  } else if (tag === "color") {
    if (arg) out.color = arg.startsWith("#") ? arg : resolveHighlight(arg) || arg;
  } else if (tag === "big") {
    out.scale = (run.scale || 1) * 1.4;
  } else if (tag === "small") {
    out.scale = (run.scale || 1) * 0.72;
  } else if (tag === "b") {
    out.weight = 900;
  } else if (tag === "i") {
    out.italic = true;
  }
  return out;
}

function parseInline(text, depth = 0) {
  if (depth > 4) return [{ text }];
  const runs = [];
  let cursor = 0;
  // Fresh regex per call — avoids shared lastIndex when we recurse.
  const pattern = new RegExp(TAG_SOURCE, "g");
  let match;
  while ((match = pattern.exec(text)) !== null) {
    // Guard against zero-width matches (defensive).
    if (match[0].length === 0) {
      pattern.lastIndex += 1;
      continue;
    }
    if (match.index > cursor) {
      runs.push({ text: text.slice(cursor, match.index) });
    }
    const [, tag, arg, inner] = match;
    const innerRuns = inner ? parseInline(inner, depth + 1) : [{ text: "" }];
    innerRuns.forEach((run) => runs.push(decorateRun(run, tag, arg)));
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) {
    runs.push({ text: text.slice(cursor) });
  }
  return runs.length ? runs : [{ text }];
}

function classifyLine(rawLine) {
  const line = rawLine.replace(/\s+$/g, "");
  if (line.trim() === "") return { kind: "break", text: "" };
  if (/^---+\s*$/.test(line)) return { kind: "rule", text: "" };
  const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
  if (headingMatch) {
    const level = headingMatch[1].length;
    return { kind: `h${level}`, text: headingMatch[2] };
  }
  return { kind: "body", text: line };
}

export function parseBlockText(source = "") {
  const lines = String(source).replace(/\r/g, "").split("\n");
  return lines.map((raw) => {
    const { kind, text } = classifyLine(raw);
    const runs = kind === "break" || kind === "rule" ? [] : parseInline(text);
    return {
      kind,
      runs,
      raw,
      defaults: KIND_DEFAULTS[kind] || KIND_DEFAULTS.body,
    };
  });
}

// Returns true if the source contains nothing renderable
// (no headings, no body lines). Used by the renderer to fall back
// to the legacy single-word path when block mode is on but empty.
export function isBlockSourceEmpty(source) {
  if (!source) return true;
  return !String(source).split("\n").some((line) => {
    const trimmed = line.trim();
    return trimmed && !/^---+$/.test(trimmed);
  });
}
