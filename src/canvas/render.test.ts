// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { Canvas, CanvasElement } from "../format/types";
import { renderCanvasSvg } from "./render";

const style = { fill: "#e3eaf4", stroke: "#2b4c7e", strokeWidth: 2 };
const noImages = { resolveImage: () => undefined };

function canvasOf(entries: [string, CanvasElement][]): Canvas {
  return {
    version: 1,
    id: "dgm_t",
    background: "#ffffff",
    elements: Object.fromEntries(entries),
    order: entries.map(([id]) => id),
  };
}

function parse(svg: string): Document {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  return doc;
}

const rect = (shape: string, text?: string): CanvasElement => ({
  type: "shape",
  shape,
  x: 100,
  y: 50,
  w: 200,
  h: 80,
  rotation: 0,
  style,
  ...(text !== undefined ? { text: { value: text, fontSize: 16, align: "center" as const } } : {}),
});

describe("renderCanvasSvg", () => {
  it("renders an empty canvas as a small valid SVG", () => {
    const svg = renderCanvasSvg(canvasOf([]), noImages);
    const doc = parse(svg);
    const root = doc.documentElement;
    expect(root.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    expect(root.getAttribute("viewBox")).toMatch(/^0 0 \d+ \d+$/);
    expect(svg.length).toBeLessThan(500);
  });

  it("is standalone with a white background", () => {
    const svg = renderCanvasSvg(canvasOf([["a", rect("basic.rect")]]), noImages);
    const doc = parse(svg);
    const bg = doc.querySelector("svg > rect");
    expect(bg?.getAttribute("fill")).toBe("#ffffff");
  });

  it("fits the viewBox to the bounds plus padding", () => {
    const doc = parse(renderCanvasSvg(canvasOf([["a", rect("basic.rect")]]), noImages));
    const [x, y, w, h] = doc.documentElement.getAttribute("viewBox")!.split(" ").map(Number);
    expect(x).toBeLessThan(100);
    expect(y).toBeLessThan(50);
    expect(x + w).toBeGreaterThan(300);
    expect(y + h).toBeGreaterThan(130);
    expect(w).toBeLessThan(300);
    expect(doc.documentElement.getAttribute("width")).toBe(String(w));
  });

  it("renders each element type", () => {
    const c = canvasOf([
      ["r", rect("basic.rect")],
      ["e", rect("basic.ellipse")],
      ["d", rect("basic.diamond")],
      ["t", { type: "text", x: 0, y: 0, w: 100, h: 30, rotation: 0, text: { value: "Note", fontSize: 14, align: "left" } }],
      [
        "l",
        {
          type: "connector",
          from: { point: [0, 0] },
          to: { point: [100, 100] },
          routing: "straight",
          waypoints: [],
          style: { stroke: "#1c2430", strokeWidth: 2 },
          startArrow: "none",
          endArrow: "arrow",
        },
      ],
      ["i", { type: "image", assetId: "abc.png", x: 0, y: 0, w: 50, h: 50, rotation: 0 }],
    ]);
    const doc = parse(renderCanvasSvg(c, { resolveImage: () => "data:image/png;base64,AAAA" }));
    expect(doc.querySelector("rect[width='200']")).not.toBeNull();
    expect(doc.querySelector("ellipse")).not.toBeNull();
    expect(doc.querySelector("polygon")).not.toBeNull();
    expect(doc.querySelectorAll("text").length).toBeGreaterThanOrEqual(1);
    expect(doc.querySelector("path")).not.toBeNull();
    expect(doc.querySelector("image")).not.toBeNull();
  });

  it("escapes text", () => {
    const svg = renderCanvasSvg(canvasOf([["a", rect("basic.rect", `a <b> & "c" 'd'`)]]), noImages);
    expect(svg).not.toContain("<b>");
    expect(svg).toContain("&lt;b&gt; &amp;");
    const doc = parse(svg);
    expect(doc.querySelector("text")?.textContent).toBe(`a <b> & "c" 'd'`);
  });

  it("escapes the background value", () => {
    const c = { ...canvasOf([]), background: `"><script>` };
    parse(renderCanvasSvg(c, noImages));
  });

  it("embeds images as the resolved data URIs", () => {
    const uri = "data:image/png;base64,iVBORw0KGgo=";
    const c = canvasOf([["i", { type: "image", assetId: "abc.png", x: 0, y: 0, w: 50, h: 40, rotation: 0 }]]);
    const svg = renderCanvasSvg(c, { resolveImage: (id) => (id === "abc.png" ? uri : undefined) });
    expect(svg).toContain(`href="${uri}"`);
    expect(svg).not.toContain("egaku-asset");
  });

  it("draws a placeholder for an image it cannot resolve", () => {
    const c = canvasOf([["i", { type: "image", assetId: "gone.png", x: 0, y: 0, w: 50, h: 40, rotation: 0 }]]);
    const doc = parse(renderCanvasSvg(c, noImages));
    expect(doc.querySelector("image")).toBeNull();
    expect(doc.documentElement.textContent).toContain("Image missing");
  });

  it("renders unknown shapes as labeled placeholder boxes", () => {
    const c = canvasOf([["u", rect("acme.widget")]]);
    const doc = parse(renderCanvasSvg(c, noImages));
    expect(doc.querySelector("rect[stroke-dasharray]")).not.toBeNull();
    expect(doc.documentElement.textContent).toContain("acme.widget");
  });

  it("draws dashed and dotted strokes, and solid ones without a dash pattern", () => {
    const line = (dash?: "solid" | "dashed" | "dotted"): CanvasElement => ({
      type: "connector",
      from: { point: [0, 0] },
      to: { point: [100, 0] },
      routing: "straight",
      waypoints: [],
      style: { stroke: "#000", strokeWidth: 2, ...(dash ? { dash } : {}) },
      startArrow: "none",
      endArrow: "arrow",
    });
    const dashOf = (el: CanvasElement) =>
      parse(renderCanvasSvg(canvasOf([["x", el]]), noImages))
        .querySelector("g[data-element-id] path, g[data-element-id] rect")!
        .getAttribute("stroke-dasharray");
    expect(dashOf(line("dashed"))).toBe("8 6");
    expect(dashOf(line("dotted"))).toBe("2 4");
    expect(dashOf(line("solid"))).toBeNull();
    expect(dashOf(line())).toBeNull();
    const dashedBox = { ...rect("basic.rect"), style: { ...style, dash: "dashed" as const } } as CanvasElement;
    expect(dashOf(dashedBox)).toBe("8 6");
  });

  it("keeps working with connector ends attached to elements", () => {
    const c = canvasOf([
      ["a", rect("basic.rect")],
      [
        "l",
        {
          type: "connector",
          from: { elementId: "a", anchor: "right" },
          to: { elementId: "gone", anchor: "auto" },
          routing: "orthogonal",
          waypoints: [[320, 90]],
          style: { stroke: "#000", strokeWidth: 2 },
          startArrow: "circle",
          endArrow: "triangle",
        },
      ],
    ]);
    const doc = parse(renderCanvasSvg(c, noImages));
    expect(doc.querySelectorAll("path, polyline, line").length).toBeGreaterThan(0);
    expect(doc.documentElement.getAttribute("viewBox")).not.toContain("NaN");
  });

  it("wraps long text into several lines", () => {
    const long = "word ".repeat(40);
    const doc = parse(renderCanvasSvg(canvasOf([["a", rect("basic.rect", long)]]), noImages));
    expect(doc.querySelectorAll("tspan").length).toBeGreaterThan(1);
  });
});
