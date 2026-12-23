// Serializes a TipTap document to Markdown. Pure: no DOM, no Tauri.
import type { JSONContent } from "@tiptap/core";

import { evaluateSheet, formatValue, toAddress, columnToName } from "../blocks/sheet/engine";
import { sheetRows } from "../blocks/sheet/svg";
import type { ChartAttrs, SheetAttrs } from "../format/types";
import { getI18n } from "../i18n";

export interface MarkdownResult {
  markdown: string;
  /** Image asset ids referenced as `assets/<assetId>`. */
  images: string[];
  /** Diagram ids referenced as `assets/<id>.svg`. */
  diagrams: string[];
  /** Charts referenced as `assets/<id>.svg`; the caller renders their SVG. */
  charts: ChartAttrs[];
}

interface Collector {
  images: Set<string>;
  diagrams: Set<string>;
  charts: Map<string, ChartAttrs>;
}

export function documentToMarkdown(doc: JSONContent): MarkdownResult {
  const found: Collector = { images: new Set(), diagrams: new Set(), charts: new Map() };
  const body = blocks(doc.content ?? [], found);
  return {
    markdown: `${body}\n`,
    images: [...found.images],
    diagrams: [...found.diagrams],
    charts: [...found.charts.values()],
  };
}

function blocks(nodes: JSONContent[], found: Collector): string {
  return nodes
    .map((node) => block(node, found))
    .filter((text) => text !== "")
    .join("\n\n");
}

function block(node: JSONContent, found: Collector): string {
  switch (node.type) {
    case "paragraph":
      return inline(node.content ?? [], false);
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 1));
      const text = inline(node.content ?? [], true);
      return text === "" ? "" : `${"#".repeat(level)} ${text}`;
    }
    case "bulletList":
      return (node.content ?? []).map((item) => listItem(item, "- ", found)).join("\n");
    case "orderedList": {
      const start = Number(node.attrs?.start);
      const first = Number.isInteger(start) ? start : 1;
      return (node.content ?? [])
        .map((item, index) => listItem(item, `${first + index}. `, found))
        .join("\n");
    }
    case "listItem":
      return listItem(node, "- ", found);
    case "blockquote":
      return blocks(node.content ?? [], found)
        .split("\n")
        .map((line) => (line === "" ? ">" : `> ${line}`))
        .join("\n");
    case "codeBlock":
      return codeBlock(node);
    case "horizontalRule":
      return "---";
    case "image": {
      const assetId = String(node.attrs?.assetId ?? "");
      if (!assetId) return "";
      found.images.add(assetId);
      return `![${escapeAlt(String(node.attrs?.alt ?? ""))}](assets/${assetId})`;
    }
    case "diagram": {
      const id = String(node.attrs?.id ?? "");
      if (!id) return "";
      found.diagrams.add(id);
      return `![${getI18n().t("export.diagramAlt")}](assets/${id}.svg)`;
    }
    case "chart": {
      const attrs = node.attrs as ChartAttrs | undefined;
      if (!attrs?.id) return "";
      found.charts.set(attrs.id, attrs);
      return `![${escapeAlt(attrs.title || getI18n().t("export.chartAlt"))}](assets/${attrs.id}.svg)`;
    }
    case "sheet":
      return sheetTable(node.attrs as SheetAttrs | undefined);
    default:
      return unknown(node, found);
  }
}

/** The table's name in bold, then a GFM table of its computed, formatted values. */
function sheetTable(attrs: SheetAttrs | undefined): string {
  if (!attrs || !(attrs.rows > 0) || !(attrs.columns > 0)) return "";
  const { locale } = getI18n();
  const values = evaluateSheet(attrs);
  const shown = sheetRows(attrs, values);
  const line = (row: number) =>
    Array.from({ length: attrs.columns }, (_, col) => {
      const address = toAddress(col, row);
      return tableCell(formatValue(values.get(address) ?? null, attrs.cells[address]?.format, locale));
    });
  const aligns = Array.from({ length: attrs.columns }, (_, col) => {
    const found = Array.from({ length: attrs.rows }, (_, row) => attrs.cells[toAddress(col, row)]?.align).find(Boolean);
    return found === "right" ? "---:" : found === "center" ? ":---:" : found === "left" ? ":---" : "---";
  });
  const head = shown.header ? line(0) : Array.from({ length: attrs.columns }, (_, col) => columnToName(col));
  const rows = [head, aligns];
  for (let row = shown.first; row < shown.end; row++) rows.push(line(row));
  const table = rows.map((cells) => `| ${cells.join(" | ")} |`).join("\n");
  const name = attrs.name.trim();
  return name ? `**${escapeText(name.replace(/\s+/g, " "))}**\n\n${table}` : table;
}

/** Keeps a value inside its cell: pipes and backslashes are escaped, line breaks become `<br>`. */
function tableCell(text: string): string {
  return text
    .replace(/[\\|*_`[\]<>~]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "<br>")
    .trim();
}

function unknown(node: JSONContent, found: Collector): string {
  const children = node.content ?? [];
  if (children.length === 0) return node.text ? escapeText(node.text) : "";
  if (children.some((child) => child.type === "text" || child.type === "hardBreak")) {
    return inline(children, false);
  }
  return blocks(children, found);
}

function listItem(item: JSONContent, marker: string, found: Collector): string {
  const parts: string[] = [];
  for (const child of item.content ?? []) {
    const text = block(child, found);
    if (text === "") continue;
    const nested = child.type === "bulletList" || child.type === "orderedList";
    parts.push(parts.length === 0 ? text : `${nested ? "\n" : "\n\n"}${text}`);
  }
  const indent = " ".repeat(marker.length);
  return parts
    .join("")
    .split("\n")
    .map((line, index) => {
      if (index === 0) return `${marker}${line}`;
      return line === "" ? "" : `${indent}${line}`;
    })
    .join("\n");
}

function codeBlock(node: JSONContent): string {
  const code = (node.content ?? []).map((child) => child.text ?? "").join("");
  const fence = "`".repeat(Math.max(3, longestRun(code, "`") + 1));
  const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
  return `${fence}${language}\n${code}\n${fence}`;
}

// ── Inline content ──────────────────────────────────────────────────────

function inline(nodes: JSONContent[], singleLine: boolean): string {
  const text = nodes
    .map((node) => {
      if (node.type === "hardBreak") return singleLine ? " " : "\\\n";
      if (node.type === "text") return textNode(node);
      return node.content ? inline(node.content, singleLine) : "";
    })
    .join("");
  return escapeLineStarts(text);
}

function textNode(node: JSONContent): string {
  const text = node.text ?? "";
  const marks = node.marks ?? [];
  const has = (type: string) => marks.some((mark) => mark.type === type);
  const lead = /^\s*/.exec(text)?.[0] ?? "";
  const core = text.trim();
  if (core === "") return escapeText(text);
  const trail = text.slice(lead.length + core.length);

  let out = has("code") ? inlineCode(core) : escapeText(core);
  if (has("bold")) out = `**${out}**`;
  if (has("strike")) out = `~~${out}~~`;
  if (has("underline")) out = `<u>${out}</u>`;
  if (has("italic")) out = `_${out}_`;
  const link = marks.find((mark) => mark.type === "link");
  if (link) out = `[${out}](${encodeHref(String(link.attrs?.href ?? ""))})`;
  return `${lead}${out}${trail}`;
}

function inlineCode(code: string): string {
  const fence = "`".repeat(longestRun(code, "`") + 1);
  const pad = code.startsWith("`") || code.endsWith("`") ? " " : "";
  return `${fence}${pad}${code}${pad}${fence}`;
}

function longestRun(text: string, char: string): number {
  let longest = 0;
  let run = 0;
  for (const c of text) {
    run = c === char ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

function escapeText(text: string): string {
  return text.replace(/[\\*_`[\]<>~]/g, "\\$&");
}

function escapeAlt(text: string): string {
  return text.replace(/\s+/g, " ").replace(/[\\[\]]/g, "\\$&");
}

function encodeHref(href: string): string {
  return href.replace(/[ ()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Stops text that looks like a heading, list item or rule from becoming one. */
function escapeLineStarts(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/^(\s*)(#{1,6})(?=\s|$)/, "$1\\$2")
        .replace(/^(\s*)([-+])(?=\s)/, "$1\\$2")
        .replace(/^(\s*\d+)([.)])(?=\s)/, "$1\\$2"),
    )
    .join("\n");
}
