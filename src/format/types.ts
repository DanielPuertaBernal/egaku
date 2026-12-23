// Types for the .egaku v1 format. See docs/file-format.md.

import type { JSONContent } from "@tiptap/core";

export interface Manifest {
  format: "egaku";
  version: number;
  appVersion: string;
  title: string;
  createdAt: string;
  modifiedAt: string;
  /** Fields written by newer versions are kept as they are. */
  [extra: string]: unknown;
}

export interface OpenedDocument {
  sessionId: number;
  path: string | null;
  manifest: Manifest;
  document: JSONContent;
  /** True when the file comes from a newer Egaku: it can be shown but not saved. */
  readOnly: boolean;
}

// ── Custom TipTap block nodes ───────────────────────────────────────────

export interface ImageAttrs {
  /** `<sha256>.<ext>`, served by `assetUrl()`. */
  assetId: string;
  alt: string;
  width: number | null;
}

export interface DiagramAttrs {
  /** `dgm_<ulid>`; the canvas is loaded with `getCanvas()`. */
  id: string;
  width: number | null;
}

export type ChartKind = "bar" | "line" | "area" | "pie" | "scatter";

export type ChartCell = string | number | null;

export interface ChartTable {
  /** The first column holds the categories; every other column is a series. */
  columns: string[];
  rows: ChartCell[][];
}

export interface ChartAttrs {
  /** `cht_<ulid>`. */
  id: string;
  kind: ChartKind;
  title: string;
  table: ChartTable;
  options: { stacked: boolean; legend: boolean };
  /** Set when the chart is linked to a table: its `table` is then a synced copy of that range. */
  source?: { sheetId: string; range: string };
}

// ── Data tables (sheets) ─────────────────────────────────────────────────

/** Display formats a cell can use. `date` renders a date serial number. */
export type CellFormat = "general" | "number" | "integer" | "percent" | "currency" | "date";

export interface SheetCell {
  /** Raw input: a literal, or a formula when it starts with "=". */
  v: string;
  format?: CellFormat;
  align?: "left" | "center" | "right";
  bold?: boolean;
}

export interface SheetAttrs {
  /** "sht_<ulid>" */
  id: string;
  name: string;
  rows: number;
  columns: number;
  /** Sparse, keyed by address ("A1"). */
  cells: Record<string, SheetCell>;
  colWidths?: number[];
  headerRow: boolean;
}

// ── Diagram canvas ───────────────────────────────────────────────────────

export interface Canvas {
  version: 1;
  id: string;
  background: string;
  elements: Record<string, CanvasElement>;
  /** Z-order, from back to front. */
  order: string[];
}

export type CanvasElement =
  | ShapeElement
  | ImageElement
  | TextElement
  | ConnectorElement;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrees, clockwise, around the center. */
  rotation: number;
}

/** Elements with the same `groupId` are selected, moved and copied together. */
export interface Groupable {
  groupId?: string;
}

/** How a stroke is drawn. Absent means `solid`. */
export type LineDash = "solid" | "dashed" | "dotted";

export interface Stroke {
  stroke: string;
  strokeWidth: number;
  dash?: LineDash;
}

export interface TextContent {
  value: string;
  fontSize: number;
  align: "left" | "center" | "right";
}

export interface ShapeElement extends Box, Groupable {
  type: "shape";
  /** Library-qualified key, e.g. `basic.rect`, `basic.ellipse`, `basic.diamond`. */
  shape: string;
  style: Stroke & { fill: string };
  text?: TextContent;
}

export interface ImageElement extends Box, Groupable {
  type: "image";
  assetId: string;
}

export interface TextElement extends Box, Groupable {
  type: "text";
  text: TextContent;
}

/** A connector end is either attached to an element or free at a point. */
export type ConnectorEnd =
  | { elementId: string; anchor: "auto" | "top" | "right" | "bottom" | "left" }
  | { point: [number, number] };

export type ArrowHead =
  | "none"
  | "arrow"
  | "triangle"
  | "circle"
  | "triangleOpen"
  | "diamond"
  | "diamondOpen"
  | "one"
  | "onlyOne"
  | "zeroOrOne"
  | "many"
  | "oneOrMany"
  | "zeroOrMany";

export interface ConnectorElement extends Groupable {
  type: "connector";
  from: ConnectorEnd;
  to: ConnectorEnd;
  routing: "straight" | "orthogonal";
  waypoints: [number, number][];
  style: Stroke;
  startArrow: ArrowHead;
  endArrow: ArrowHead;
}
