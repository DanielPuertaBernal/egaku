// Lays a TipTap document out on A4 pages as drawing operations. Pure: text is measured through
// a `Measurer`, so the engine runs the same with the real fonts and with a fake in tests.
import type { JSONContent } from "@tiptap/core";

import { getI18n } from "../../i18n";
import type { DrawOp, FontKey, Measurer, MediaSize, MediaSizes, PageGeometry, PdfPage } from "./types";

export const A4: PageGeometry = { width: 595.28, height: 841.89, margin: 56 };

const BODY = 11;
const LINE_HEIGHT = 1.65;
const HEADING_LINE_HEIGHT = 1.25;
const INK = "#1c2430";
const MUTED = "#5b6677";
const RULE = "#b4bdc9";
const LINK = "#2b4c7e";
const CODE_BACKGROUND = "#eef1f4";
const HR = "#d5dbe3";
/** Width of the sheet's text column in CSS pixels, to turn image widths into fractions of the page. */
const SHEET_TEXT_PX = 616;
const HEADINGS = [
  { em: 2.1, mt: 0, mb: 0.4 },
  { em: 1.5, mt: 1.4, mb: 0.4 },
  { em: 1.2, mt: 1.4, mb: 0.4 },
];
const LIST_INDENT = 20;
const QUOTE_INDENT = 12;
const CODE_SIZE = 9.5;
const CODE_LINE = 14;
const CODE_PAD_X = 8;
const CODE_PAD_Y = 7;
const EPS = 0.01;

interface Decor {
  id: number;
  kind: "bar" | "panel";
  x: number;
  w: number;
  color: string;
}

/** An indivisible vertical slice of a block. Op `y` values are relative to the slice top. */
interface Item {
  height: number;
  ops: DrawOp[];
  decor: Decor[];
  /** Baseline of the first text line, for list markers. */
  baseline?: number;
}

interface Block {
  items: Item[];
  /** Lines of a paragraph may be split across pages; images and rules may not. */
  breakable: boolean;
  /** Drawn again at the top of every page a breakable block continues on (a table's header row). */
  repeat?: Item;
  keepWithNext: boolean;
  /** Margins in points; undefined takes the container's default gap (top) or zero (bottom). */
  mt?: number;
  mb?: number;
}

interface Context {
  x: number;
  width: number;
  color: string;
  gap: number;
  decor: Decor[];
  depth: number;
}

interface Env {
  measure: Measurer;
  media: MediaSizes;
  page: PageGeometry;
  nextId: () => number;
}

// ── Inline runs ──────────────────────────────────────────────────────────

interface Run {
  text: string;
  font: FontKey;
  size: number;
  color: string;
  strike?: boolean;
  underline?: boolean;
  href?: string;
  code?: boolean;
}

type Piece = Run | "break";

interface Segment extends Run {
  x: number;
  w: number;
}

interface Line {
  segments: Segment[];
  height: number;
}

function fontFor(bold: boolean, italic: boolean): FontKey {
  if (bold && italic) return "serif-bolditalic";
  if (bold) return "serif-bold";
  return italic ? "serif-italic" : "serif";
}

function runsOf(nodes: JSONContent[], size: number, color: string, bold: boolean): Piece[] {
  const out: Piece[] = [];
  for (const node of nodes) {
    if (node.type === "hardBreak") {
      out.push("break");
      continue;
    }
    if (typeof node.text !== "string" || node.text === "") continue;
    const marks = node.marks ?? [];
    const has = (type: string) => marks.some((mark) => mark.type === type);
    const link = marks.find((mark) => mark.type === "link");
    const href = typeof link?.attrs?.href === "string" ? link.attrs.href : undefined;
    const code = has("code");
    out.push({
      text: node.text,
      font: code ? "mono" : fontFor(bold || has("bold"), has("italic")),
      size: code ? size * 0.85 : size,
      color: href ? LINK : color,
      strike: has("strike") || undefined,
      underline: has("underline") || Boolean(href) || undefined,
      href,
      code: code || undefined,
    });
  }
  return out;
}

function sameStyle(a: Run, b: Run): boolean {
  return (
    a.font === b.font &&
    a.size === b.size &&
    a.color === b.color &&
    a.strike === b.strike &&
    a.underline === b.underline &&
    a.href === b.href &&
    a.code === b.code
  );
}

/** Unbreakable chunks: words (possibly spanning marks) and runs of spaces. */
interface Chunk {
  space: boolean;
  parts: Run[];
}

function chunksOf(pieces: Run[]): Chunk[] {
  const chunks: Chunk[] = [];
  let current: Chunk | null = null;
  const close = () => {
    if (current) chunks.push(current);
    current = null;
  };
  for (const piece of pieces) {
    const tokens = piece.text.match(/\s+|[^\s\-–—]+[-–—]*|[-–—]+/g) ?? [];
    tokens.forEach((token, index) => {
      if (/^\s/.test(token)) {
        close();
        chunks.push({ space: true, parts: [{ ...piece, text: " " }] });
        return;
      }
      current ??= { space: false, parts: [] };
      current.parts.push({ ...piece, text: token });
      if (/[-–—]$/.test(token) && index < tokens.length - 1) close();
    });
  }
  close();
  return chunks;
}

function wrapRuns(pieces: Piece[], width: number, env: Env, lineHeight: number): Line[] {
  const paragraphs: Run[][] = [[]];
  for (const piece of pieces) {
    if (piece === "break") paragraphs.push([]);
    else paragraphs[paragraphs.length - 1].push(piece);
  }
  const lines: Line[] = [];
  paragraphs.forEach((runs, index) => {
    const before = lines.length;
    wrapParagraph(runs, width, env, lineHeight, lines);
    // A hard break right after text or twice in a row still takes a line.
    if (lines.length === before && index < paragraphs.length - 1) {
      lines.push({ segments: [], height: BODY * lineHeight });
    }
  });
  return lines;
}

function wrapParagraph(runs: Run[], width: number, env: Env, lineHeight: number, out: Line[]): void {
  let segments: Segment[] = [];
  let x = 0;
  let height = 0;
  const flush = () => {
    while (segments.length && /^\s+$/.test(segments[segments.length - 1].text)) segments.pop();
    if (segments.length) out.push({ segments, height });
    segments = [];
    x = 0;
    height = 0;
  };
  const place = (run: Run, w: number) => {
    segments.push({ ...run, x, w });
    x += w;
    height = Math.max(height, run.size * lineHeight);
  };
  const widthOf = (run: Run) => env.measure.width(run.text, run.font, run.size);

  for (const chunk of chunksOf(runs)) {
    const w = chunk.parts.reduce((sum, part) => sum + widthOf(part), 0);
    if (chunk.space) {
      if (segments.length === 0) continue;
      if (x + w > width + EPS) {
        flush();
        continue;
      }
      place(chunk.parts[0], w);
      continue;
    }
    if (x + w > width + EPS && segments.length > 0) flush();
    if (w <= width + EPS) {
      for (const part of chunk.parts) place(part, widthOf(part));
      continue;
    }
    // A word wider than the line: fill lines character by character.
    for (const part of chunk.parts) {
      for (const char of Array.from(part.text)) {
        const cw = widthOf({ ...part, text: char });
        if (x + cw > width + EPS && segments.length > 0) flush();
        place({ ...part, text: char }, cw);
      }
    }
  }
  flush();
}

const ASCENT = 0.92;
const CONTENT = 1.25;

/** Drawing ops for one line, relative to the line top. */
function lineOps(line: Line, x0: number, top: number): { ops: DrawOp[]; baseline: number } {
  const size = Math.max(...line.segments.map((s) => s.size), 0);
  const baseline = top + (line.height - size * CONTENT) / 2 + size * ASCENT;
  const merged: Segment[] = [];
  for (const segment of line.segments) {
    const last = merged[merged.length - 1];
    if (last && sameStyle(last, segment)) {
      last.text += segment.text;
      last.w += segment.w;
    } else merged.push({ ...segment });
  }
  const ops: DrawOp[] = [];
  const decorations: DrawOp[] = [];
  for (const s of merged) {
    const x = x0 + s.x;
    if (s.code) ops.push({ type: "rect", x: x - 1, y: baseline - s.size * 0.95, w: s.w + 2, h: s.size * 1.3, color: CODE_BACKGROUND });
  }
  for (const s of merged) {
    const x = x0 + s.x;
    ops.push({ type: "text", x, y: baseline, text: s.text, font: s.font, size: s.size, color: s.color });
    if (s.underline) {
      const y = baseline + s.size * 0.14;
      decorations.push({ type: "line", x1: x, y1: y, x2: x + s.w, y2: y, width: Math.max(0.5, s.size * 0.05), color: s.color });
    }
    if (s.strike) {
      const y = baseline - s.size * 0.3;
      decorations.push({ type: "line", x1: x, y1: y, x2: x + s.w, y2: y, width: Math.max(0.5, s.size * 0.05), color: s.color });
    }
    if (s.href) {
      decorations.push({ type: "link", x, y: baseline - s.size * 0.95, w: s.w, h: s.size * 1.2, url: s.href });
    }
  }
  return { ops: [...ops, ...decorations], baseline };
}

// ── Blocks ───────────────────────────────────────────────────────────────

function textLines(lines: Line[], ctx: Context, extra: { first?: number; last?: number } = {}): Item[] {
  return lines.map((line, index) => {
    const padTop = index === 0 ? (extra.first ?? 0) : 0;
    const padBottom = index === lines.length - 1 ? (extra.last ?? 0) : 0;
    const drawn = lineOps(line, ctx.x, padTop);
    return { height: padTop + line.height + padBottom, ops: drawn.ops, decor: ctx.decor, baseline: drawn.baseline };
  });
}

function paragraph(node: JSONContent, ctx: Context, env: Env, size = BODY, bold = false, lineHeight = LINE_HEIGHT): Block | null {
  const lines = wrapRuns(runsOf(node.content ?? [], size, ctx.color, bold), ctx.width, env, lineHeight);
  if (lines.length === 0) return null;
  return { items: textLines(lines, ctx), breakable: true, keepWithNext: false };
}

function heading(node: JSONContent, ctx: Context, env: Env): Block | null {
  const level = Math.min(3, Math.max(1, Number(node.attrs?.level) || 1));
  const spec = HEADINGS[level - 1];
  const size = BODY * spec.em;
  const block = paragraph(node, ctx, env, size, true, HEADING_LINE_HEIGHT);
  if (!block) return null;
  return { ...block, keepWithNext: true, mt: spec.mt * size, mb: spec.mb * size };
}

function codeBlock(node: JSONContent, ctx: Context, env: Env): Block | null {
  const text = (node.content ?? []).map((child) => child.text ?? "").join("").replace(/\t/g, "    ").replace(/\r\n?/g, "\n");
  if (text === "") return null;
  const panel: Decor = { id: env.nextId(), kind: "panel", x: ctx.x, w: ctx.width, color: CODE_BACKGROUND };
  const inner: Context = { ...ctx, x: ctx.x + CODE_PAD_X, width: ctx.width - 2 * CODE_PAD_X, decor: [...ctx.decor, panel] };
  const lines: Line[] = [];
  for (const raw of text.replace(/\n$/, "").split("\n")) {
    if (raw === "") {
      lines.push({ segments: [], height: CODE_LINE });
      continue;
    }
    let segments: Segment[] = [];
    let x = 0;
    let chunk = "";
    let chunkW = 0;
    const commit = () => {
      if (chunk) segments.push({ text: chunk, font: "mono", size: CODE_SIZE, color: INK, x: x - chunkW, w: chunkW });
      chunk = "";
      chunkW = 0;
    };
    for (const char of Array.from(raw)) {
      const w = env.measure.width(char, "mono", CODE_SIZE);
      if (x + w > inner.width + EPS && x > 0) {
        commit();
        lines.push({ segments, height: CODE_LINE });
        segments = [];
        x = 0;
      }
      chunk += char;
      chunkW += w;
      x += w;
    }
    commit();
    lines.push({ segments, height: CODE_LINE });
  }
  return { items: textLines(lines, inner, { first: CODE_PAD_Y, last: CODE_PAD_Y }), breakable: true, keepWithNext: false };
}

function media(
  kind: "image" | "diagram" | "chart" | "sheet",
  id: string,
  size: MediaSize,
  attrWidth: unknown,
  ctx: Context,
  env: Env,
): Block {
  if (!id || !size || !(size.width > 0) || !(size.height > 0)) {
    const text = getI18n().t(`export.${kind}Unavailable`);
    const run: Run = { text, font: "serif-italic", size: BODY, color: MUTED };
    const lines = wrapRuns([run], ctx.width, env, LINE_HEIGHT);
    return { items: textLines(lines, ctx), breakable: false, keepWithNext: false, mt: BODY * 1.25, mb: BODY * 1.25 };
  }
  const wanted = typeof attrWidth === "number" && attrWidth > 0 ? attrWidth : kind === "chart" ? SHEET_TEXT_PX : size.width;
  let w = Math.min(1, wanted / SHEET_TEXT_PX) * ctx.width;
  let h = (w * size.height) / size.width;
  const limit = env.page.height - 2 * env.page.margin;
  if (h > limit) {
    w *= limit / h;
    h = limit;
  }
  const x = ctx.x + (ctx.width - w) / 2;
  const key = `${kind}:${id}`;
  const op: DrawOp = kind === "image" ? { type: "image", x, y: 0, w, h, key } : { type: "svg", x, y: 0, w, h, key };
  return { items: [{ height: h, ops: [op], decor: ctx.decor }], breakable: false, keepWithNext: false, mt: BODY * 1.25, mb: BODY * 1.25 };
}

/**
 * A table, drawn as one SVG per row so it can break across pages between rows. The header row,
 * when the table has one, is repeated at the top of each page. Tables wider than the text
 * column are scaled down to it; narrower ones keep their size relative to a full-width chart.
 */
function sheet(node: JSONContent, ctx: Context, env: Env): Block {
  const id = String(node.attrs?.id ?? "");
  const size = id ? (env.media.sheets?.[id] ?? null) : null;
  if (!size || !(size.width > 0) || !(size.rowHeight > 0)) return media("sheet", id, null, null, ctx, env);
  const w = Math.min(ctx.width, (size.width / SHEET_TEXT_PX) * ctx.width);
  const rowHeight = (size.rowHeight * w) / size.width;
  const row = (part: string): Item => ({
    height: rowHeight,
    ops: [{ type: "svg", x: ctx.x, y: 0, w, h: rowHeight, key: `sheet:${id}:${part}` }],
    decor: ctx.decor,
  });
  const items: Item[] = [];
  if (size.name) {
    const caption: Run = { text: size.name, font: "serif-bold", size: BODY, color: ctx.color };
    const lines = wrapRuns([caption], ctx.width, env, LINE_HEIGHT);
    items.push(...textLines(lines, ctx));
  }
  const header = size.header ? row("h") : undefined;
  if (header) items.push(header);
  for (let r = size.first; r < size.end; r++) items.push(row(String(r)));
  return { items, breakable: true, repeat: header, keepWithNext: false, mt: BODY * 1.25, mb: BODY * 1.25 };
}

function horizontalRule(ctx: Context): Block {
  const line: DrawOp = { type: "line", x1: ctx.x, y1: 0.5, x2: ctx.x + ctx.width, y2: 0.5, width: 0.75, color: HR };
  return { items: [{ height: 1, ops: [line], decor: ctx.decor }], breakable: false, keepWithNext: false, mt: BODY * 2, mb: BODY * 2 };
}

function list(node: JSONContent, ctx: Context, env: Env): Block[] {
  const ordered = node.type === "orderedList";
  const start = Number(node.attrs?.start);
  const first = Number.isInteger(start) ? start : 1;
  const out: Block[] = [];
  (node.content ?? []).forEach((item, index) => {
    const inner: Context = { ...ctx, x: ctx.x + LIST_INDENT, width: ctx.width - LIST_INDENT, gap: 0, depth: ctx.depth + 1 };
    const blocks = blocksOf(item.content ?? [], inner, env);
    const head = blocks[0]?.items[0];
    if (!head) return;
    const baseline = head.baseline ?? (BODY * LINE_HEIGHT) / 2 + BODY * 0.3;
    if (ordered) {
      const label = `${first + index}.`;
      const w = env.measure.width(label, "serif", BODY);
      head.ops.unshift({ type: "text", x: ctx.x + LIST_INDENT - 5 - w, y: baseline, text: label, font: "serif", size: BODY, color: ctx.color });
    } else {
      head.ops.unshift({
        type: "ellipse",
        cx: ctx.x + LIST_INDENT - 8,
        cy: baseline - BODY * 0.3,
        r: 1.8,
        filled: ctx.depth % 2 === 0,
        color: ctx.color,
      });
    }
    out.push(...blocks);
  });
  return out;
}

function blockquote(node: JSONContent, ctx: Context, env: Env): Block[] {
  const bar: Decor = { id: env.nextId(), kind: "bar", x: ctx.x, w: 2.2, color: RULE };
  const inner: Context = {
    ...ctx,
    x: ctx.x + QUOTE_INDENT,
    width: ctx.width - QUOTE_INDENT,
    color: MUTED,
    gap: BODY * 0.5,
    decor: [...ctx.decor, bar],
  };
  return blocksOf(node.content ?? [], inner, env);
}

function blockOf(node: JSONContent, ctx: Context, env: Env): Block[] {
  switch (node.type) {
    case "paragraph": {
      const block = paragraph(node, ctx, env);
      return block ? [block] : [];
    }
    case "heading": {
      const block = heading(node, ctx, env);
      return block ? [block] : [];
    }
    case "bulletList":
    case "orderedList":
      return list(node, ctx, env);
    case "listItem":
      return blocksOf(node.content ?? [], ctx, env);
    case "blockquote":
      return blockquote(node, ctx, env);
    case "codeBlock": {
      const block = codeBlock(node, ctx, env);
      return block ? [block] : [];
    }
    case "horizontalRule":
      return [horizontalRule(ctx)];
    case "image": {
      const id = String(node.attrs?.assetId ?? "");
      return [media("image", id, env.media.images[id] ?? null, node.attrs?.width, ctx, env)];
    }
    case "diagram": {
      const id = String(node.attrs?.id ?? "");
      return [media("diagram", id, env.media.diagrams[id] ?? null, node.attrs?.width, ctx, env)];
    }
    case "chart": {
      const id = String(node.attrs?.id ?? "");
      return [media("chart", id, env.media.charts[id] ?? null, null, ctx, env)];
    }
    case "sheet":
      return [sheet(node, ctx, env)];
    default: {
      if (!node.content) return [];
      const hasBlocks = node.content.some((child) => child.type !== "text" && child.type !== "hardBreak");
      if (!hasBlocks) {
        const block = paragraph(node, ctx, env);
        return block ? [block] : [];
      }
      return blocksOf(node.content, ctx, env);
    }
  }
}

function blocksOf(nodes: JSONContent[], ctx: Context, env: Env): Block[] {
  const out: Block[] = [];
  for (const node of nodes) {
    const blocks = blockOf(node, ctx, env);
    if (blocks.length === 0) continue;
    // The first block of a container keeps its margin undefined: the parent container sets it.
    if (out.length > 0 && blocks[0].mt === undefined) blocks[0].mt = ctx.gap;
    out.push(...blocks);
  }
  return out;
}

// ── Pagination ───────────────────────────────────────────────────────────

interface PageAcc {
  ops: DrawOp[];
  extents: Map<number, { decor: Decor; top: number; bottom: number }>;
}

function translate(op: DrawOp, dy: number): DrawOp {
  switch (op.type) {
    case "line":
      return { ...op, y1: op.y1 + dy, y2: op.y2 + dy };
    case "ellipse":
      return { ...op, cy: op.cy + dy };
    default:
      return { ...op, y: op.y + dy };
  }
}

function paginate(blocks: Block[], page: PageGeometry): PdfPage[] {
  const height = page.height - 2 * page.margin;
  const pages: PageAcc[] = [{ ops: [], extents: new Map() }];
  let y = 0;
  const newPage = () => {
    if (y === 0) return;
    pages.push({ ops: [], extents: new Map() });
    y = 0;
  };
  const sum = (items: Item[]) => items.reduce((total, item) => total + item.height, 0);
  const place = (items: Item[]) => {
    const acc = pages[pages.length - 1];
    for (const item of items) {
      for (const op of item.ops) acc.ops.push(translate(op, page.margin + y));
      for (const decor of item.decor) {
        const extent = acc.extents.get(decor.id);
        if (extent) extent.bottom = y + item.height;
        else acc.extents.set(decor.id, { decor, top: y, bottom: y + item.height });
      }
      y += item.height;
    }
  };

  let previous: Block | null = null;
  blocks.forEach((block, index) => {
    const items = block.items;
    const gap = previous ? Math.max(previous.mb ?? 0, block.mt ?? 0) : 0;
    const next = blocks[index + 1];
    if (block.keepWithNext && next && y > 0) {
      const lead = next.breakable ? next.items.slice(0, 2) : next.items.slice(0, 1);
      const need = gap + sum(items) + Math.max(block.mb ?? 0, next.mt ?? 0) + sum(lead);
      if (y + need > height + EPS) newPage();
    }
    let start = 0;
    while (start < items.length) {
      const atTop = y === 0;
      // A table continued on a new page starts with its header row again.
      const head = start > 0 ? block.repeat : undefined;
      const lead = (start === 0 && !atTop ? gap : 0) + (head?.height ?? 0);
      const room = height - y;
      let count = 0;
      let used = lead;
      while (start + count < items.length && used + items[start + count].height <= room + EPS) {
        used += items[start + count].height;
        count++;
      }
      const remaining = items.length - start;
      if (count < remaining) {
        if (block.breakable) {
          // Never leave one line alone at the end of a page, nor one line alone on the next.
          if (remaining - count === 1) count = remaining - 2;
          if (start === 0 && count < 2) count = 0;
        } else count = 0;
      }
      if (count <= 0) {
        if (!atTop) {
          newPage();
          continue;
        }
        count = block.breakable ? 1 : remaining;
      }
      y += start === 0 && !atTop ? gap : 0;
      if (head) place([head]);
      place(items.slice(start, start + count));
      start += count;
      if (start < items.length) newPage();
    }
    previous = block;
  });

  return pages
    .filter((acc) => acc.ops.length > 0 || acc.extents.size > 0)
    .map((acc) => {
      const decor: DrawOp[] = [...acc.extents.values()].map(({ decor: d, top, bottom }) => ({
        type: "rect",
        x: d.x,
        y: page.margin + top,
        w: d.w,
        h: bottom - top,
        color: d.color,
      }));
      return { ops: [...decor, ...acc.ops] };
    });
}

export interface LayoutOptions {
  measure: Measurer;
  media: MediaSizes;
  page?: PageGeometry;
}

export function layoutDocument(doc: JSONContent, options: LayoutOptions): PdfPage[] {
  const page = options.page ?? A4;
  let id = 0;
  const env: Env = { measure: options.measure, media: options.media, page, nextId: () => ++id };
  const ctx: Context = {
    x: page.margin,
    width: page.width - 2 * page.margin,
    color: INK,
    gap: BODY * 0.75,
    decor: [],
    depth: 0,
  };
  return paginate(blocksOf(doc.content ?? [], ctx, env), page);
}
