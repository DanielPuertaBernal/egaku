// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { setLanguagePreference } from "../../i18n";
import { setThemePreference } from "../../theme/theme";
import { ChartSummaryTable } from "./ChartSummaryTable";
import { DataEditor } from "./DataEditor";
import { createChartAttrs, renderChartSvg } from "./index";
import { chartLabel } from "./summary";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
const mount = (el: React.ReactElement) => {
  host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host!).render(el));
  return host;
};

beforeEach(() => setLanguagePreference("en"));
afterEach(() => {
  host?.remove();
  host = null;
  setLanguagePreference("en");
  setThemePreference("light");
});

describe("chart in Spanish", () => {
  it("renders the data editor with Spanish labels", () => {
    setLanguagePreference("es");
    const el = mount(<DataEditor id="e" attrs={createChartAttrs()} onChange={() => {}} />);
    const text = el.textContent ?? "";
    expect(text).toContain("Tipo de gráfico");
    expect(text).toContain("Título");
    expect(text).toContain("Apilado");
    expect(text).toContain("Leyenda");
    expect(text).toContain("Añadir fila");
    expect(text).toContain("Añadir columna");
    expect(text).not.toContain("Add row");
    expect(el.querySelector("[data-chart-editor]")?.getAttribute("aria-label")).toBe("Editor de datos del gráfico");
    expect([...el.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Barras",
      "Líneas",
      "Área",
      "Circular",
      "Dispersión",
    ]);
    const labels = [...el.querySelectorAll("button.chart-editor__icon")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toContain("Quitar fila 2 (B)");
    expect(labels).toContain("Quitar columna Serie 1");
  });

  it("adds columns named in the current language", () => {
    setLanguagePreference("es");
    const changes: unknown[] = [];
    const el = mount(<DataEditor id="e" attrs={createChartAttrs()} onChange={(p) => changes.push(p)} />);
    const add = [...el.querySelectorAll("button")].find((b) => b.textContent === "Añadir columna")!;
    act(() => add.click());
    expect((changes[0] as { table: { columns: string[] } }).table.columns[2]).toBe("Serie 2");
  });

  it("names the chart and its summary table in Spanish", () => {
    setLanguagePreference("es");
    const attrs = { ...createChartAttrs(), title: "Ingresos" };
    expect(chartLabel(attrs)).toBe("Gráfico de barras: Ingresos. 3 categorías, 1 serie.");
    const el = mount(<ChartSummaryTable attrs={{ ...attrs, title: "" }} locale="es-ES" />);
    expect(el.querySelector("caption")?.textContent).toBe("Datos del gráfico de barras");
  });

  it("formats summary numbers for the locale", () => {
    const attrs = createChartAttrs();
    attrs.table.rows[0][1] = 1234.5;
    const el = mount(<ChartSummaryTable attrs={attrs} locale="de-DE" />);
    expect(el.querySelector("tbody td")?.textContent).toBe("1.234,5");
  });
});

describe("createChartAttrs", () => {
  it("uses Spanish default names when the language is es", () => {
    setLanguagePreference("es");
    expect(createChartAttrs().table.columns).toEqual(["Categoría", "Serie 1"]);
  });
  it("uses English default names otherwise", () => {
    expect(createChartAttrs().table.columns).toEqual(["Category", "Series 1"]);
  });
});

describe("renderChartSvg", () => {
  it("is identical in both themes and languages for the same attrs", () => {
    const attrs = { ...createChartAttrs(), title: "T" };
    setThemePreference("light");
    setLanguagePreference("en");
    // ECharts numbers its CSS classes per render (zr0-cls-0, zr1-cls-3); that is not theme or language.
    const strip = (svg: string) => svg.replace(/zr\d+-cls-\d+/g, "zr-cls");
    const a = strip(renderChartSvg(attrs));
    setThemePreference("dark");
    setLanguagePreference("es");
    expect(strip(renderChartSvg(attrs))).toBe(a);
  });
});
