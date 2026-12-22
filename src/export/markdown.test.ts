import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import type { ChartAttrs } from "../format/types";
import { documentToMarkdown } from "./markdown";

const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const t = (text: string, ...marks: NonNullable<JSONContent["marks"]>): JSONContent => ({
  type: "text",
  text,
  ...(marks.length ? { marks } : {}),
});
const md = (...content: JSONContent[]) => documentToMarkdown(doc(...content)).markdown;

describe("blocks", () => {
  it("separates blocks with one blank line and ends with a newline", () => {
    expect(md(p(t("one")), p(t("two")))).toBe("one\n\ntwo\n");
  });

  it("serializes an empty document as a single newline", () => {
    expect(md()).toBe("\n");
  });

  it("skips empty paragraphs", () => {
    expect(md(p(t("one")), p(), p(t("two")))).toBe("one\n\ntwo\n");
  });

  it("serializes headings 1 to 6", () => {
    const heading = (level: number) => ({ type: "heading", attrs: { level }, content: [t("H")] });
    expect(md(heading(1), heading(3), heading(6))).toBe("# H\n\n### H\n\n###### H\n");
  });

  it("serializes a horizontal rule", () => {
    expect(md(p(t("a")), { type: "horizontalRule" }, p(t("b")))).toBe("a\n\n---\n\nb\n");
  });

  it("serializes a hard break as a backslash line break", () => {
    expect(md(p(t("a"), { type: "hardBreak" }, t("b")))).toBe("a\\\nb\n");
  });

  it("falls back to the text content of unknown nodes", () => {
    expect(md({ type: "mystery", content: [p(t("inside"))] })).toBe("inside\n");
  });
});

describe("marks", () => {
  it.each([
    ["bold", "**x**"],
    ["italic", "_x_"],
    ["strike", "~~x~~"],
    ["underline", "<u>x</u>"],
  ])("%s", (type, expected) => {
    expect(md(p(t("x", { type })))).toBe(`${expected}\n`);
  });

  it("serializes links", () => {
    expect(md(p(t("site", { type: "link", attrs: { href: "https://a.test/x" } })))).toBe(
      "[site](https://a.test/x)\n",
    );
  });

  it("encodes spaces and parentheses in link targets", () => {
    expect(md(p(t("s", { type: "link", attrs: { href: "https://a.test/a b(1)" } })))).toBe(
      "[s](https://a.test/a%20b%281%29)\n",
    );
  });

  it("combines marks", () => {
    expect(md(p(t("x", { type: "bold" }, { type: "italic" })))).toBe("_**x**_\n");
  });

  it("keeps surrounding spaces outside the markers", () => {
    expect(md(p(t(" x ", { type: "bold" })))).toBe(" **x** \n");
  });

  it("does not escape or style inside inline code", () => {
    expect(md(p(t("a_b*c", { type: "code" })))).toBe("`a_b*c`\n");
  });

  it("uses a longer fence for inline code with backticks", () => {
    expect(md(p(t("a`b", { type: "code" })))).toBe("``a`b``\n");
    expect(md(p(t("`a", { type: "code" })))).toBe("`` `a ``\n");
  });
});

describe("escaping", () => {
  it("escapes inline Markdown characters", () => {
    expect(md(p(t("a*b_c`d[e]f<g>h\\i~j")))).toBe("a\\*b\\_c\\`d\\[e\\]f\\<g\\>h\\\\i\\~j\n");
  });

  it("escapes block markers at the start of a line", () => {
    expect(md(p(t("# not a heading")))).toBe("\\# not a heading\n");
    expect(md(p(t("- not a list")))).toBe("\\- not a list\n");
    expect(md(p(t("+ not a list")))).toBe("\\+ not a list\n");
    expect(md(p(t("1. not a list")))).toBe("1\\. not a list\n");
    expect(md(p(t("2) not a list")))).toBe("2\\) not a list\n");
  });

  it("leaves ordinary text untouched", () => {
    expect(md(p(t("Hello, world: 3 - 2 = 1.")))).toBe("Hello, world: 3 - 2 = 1.\n");
  });
});

describe("lists and quotes", () => {
  const item = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content });

  it("serializes bullet lists", () => {
    const list = { type: "bulletList", content: [item(p(t("a"))), item(p(t("b")))] };
    expect(md(list)).toBe("- a\n- b\n");
  });

  it("serializes ordered lists from their start", () => {
    const list = { type: "orderedList", attrs: { start: 3 }, content: [item(p(t("a"))), item(p(t("b")))] };
    expect(md(list)).toBe("3. a\n4. b\n");
  });

  it("indents nested lists", () => {
    const inner = { type: "orderedList", attrs: { start: 1 }, content: [item(p(t("x")))] };
    const outer = { type: "bulletList", content: [item(p(t("a")), inner), item(p(t("b")))] };
    expect(md(outer)).toBe("- a\n  1. x\n- b\n");
  });

  it("indents the following paragraphs of an item", () => {
    const list = { type: "bulletList", content: [item(p(t("a")), p(t("more")))] };
    expect(md(list)).toBe("- a\n\n  more\n");
  });

  it("prefixes every line of a blockquote, including nested ones", () => {
    const quote = {
      type: "blockquote",
      content: [p(t("a")), { type: "blockquote", content: [p(t("b"))] }],
    };
    expect(md(quote)).toBe("> a\n>\n> > b\n");
  });
});

describe("code blocks", () => {
  const code = (text: string, language?: string): JSONContent => ({
    type: "codeBlock",
    attrs: { language: language ?? null },
    content: text ? [{ type: "text", text }] : [],
  });

  it("fences with the language", () => {
    expect(md(code("let a = 1;\nlet b = 2;", "ts"))).toBe("```ts\nlet a = 1;\nlet b = 2;\n```\n");
  });

  it("fences without a language", () => {
    expect(md(code("x"))).toBe("```\nx\n```\n");
  });

  it("uses a longer fence when the code contains backticks", () => {
    expect(md(code("a\n```\nb"))).toBe("````\na\n```\nb\n````\n");
  });

  it("handles empty code blocks", () => {
    expect(md(code(""))).toBe("```\n\n```\n");
  });

  it("does not escape the code", () => {
    expect(md(code("# a * b"))).toBe("```\n# a * b\n```\n");
  });

  it("is indented inside list items", () => {
    const list = {
      type: "bulletList",
      content: [{ type: "listItem", content: [p(t("a")), code("x\n\ny")] }],
    };
    expect(md(list)).toBe("- a\n\n  ```\n  x\n\n  y\n  ```\n");
  });
});

describe("custom blocks", () => {
  const chart: ChartAttrs = {
    id: "cht_01ABC",
    kind: "bar",
    title: "Sales [Q1]",
    table: { columns: ["A", "B"], rows: [["x", 1]] },
    options: { stacked: false, legend: true },
  };

  it("references images, diagrams and charts and collects their ids", () => {
    const hash = `${"a".repeat(64)}.png`;
    const result = documentToMarkdown(
      doc(
        { type: "image", attrs: { assetId: hash, alt: "A [cat]" } },
        { type: "diagram", attrs: { id: "dgm_01XYZ", width: 800 } },
        { type: "chart", attrs: chart },
        { type: "image", attrs: { assetId: hash, alt: "" } },
      ),
    );
    expect(result.markdown).toBe(
      [
        `![A \\[cat\\]](assets/${hash})`,
        "![Diagram](assets/dgm_01XYZ.svg)",
        "![Sales \\[Q1\\]](assets/cht_01ABC.svg)",
        `![](assets/${hash})`,
        "",
      ].join("\n\n").replace(/\n\n$/, "\n"),
    );
    expect(result.images).toEqual([hash]);
    expect(result.diagrams).toEqual(["dgm_01XYZ"]);
    expect(result.charts).toEqual([chart]);
  });

  it("names untitled charts Chart", () => {
    const result = documentToMarkdown(doc({ type: "chart", attrs: { ...chart, title: "" } }));
    expect(result.markdown).toBe("![Chart](assets/cht_01ABC.svg)\n");
  });

  it("finds blocks nested in lists and quotes", () => {
    const result = documentToMarkdown(
      doc({
        type: "blockquote",
        content: [{ type: "diagram", attrs: { id: "dgm_1", width: null } }],
      }),
    );
    expect(result.markdown).toBe("> ![Diagram](assets/dgm_1.svg)\n");
    expect(result.diagrams).toEqual(["dgm_1"]);
  });
});
