// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createTranslator } from "../../i18n/core";
import { catalog } from "../../i18n/messages";
import { shapeText } from "../shapeText";
import { SHAPES, getShape, shapesByLibrary } from "../shapes";

const en = createTranslator(catalog, "en");
const es = createTranslator(catalog, "es");
const tr = (t: typeof en, key: string) => t(key as Parameters<typeof en>[0]);
const keysOf = (groups: ReturnType<typeof shapesByLibrary>) => groups.flatMap((g) => g.shapes.map((s) => s.key));

/** Key, Spanish name and English name of the shapes this unit added. */
const NEW_SHAPES: [string, string, string][] = [
  ["infra.desktop", "Ordenador de sobremesa", "Desktop"],
  ["infra.tablet", "Tableta", "Tablet"],
  ["infra.printer", "Impresora", "Printer"],
  ["infra.iotDevice", "Dispositivo IoT", "IoT device"],
  ["infra.rack", "Armario rack", "Rack"],
  ["infra.dataCenter", "Centro de datos", "Data center"],
  ["infra.storageArray", "Matriz de almacenamiento", "Storage array"],
  ["infra.backup", "Copia de seguridad", "Backup"],
  ["infra.users", "Usuarios", "Users"],
  ["infra.office", "Oficina", "Office"],
  ["infra.mail", "Correo", "Mail"],
  ["infra.webBrowser", "Navegador web", "Web browser"],
  ["infra.application", "Aplicación", "Application"],
  ["infra.api", "API", "API"],
];

describe("infra library additions", () => {
  it.each(NEW_SHAPES)("registers %s", (key) => {
    const def = getShape(key);
    expect(def?.library).toBe("infra");
    expect(def!.size.w).toBeGreaterThan(0);
  });

  it.each(NEW_SHAPES)("%s has Spanish and English texts that match its drawing definition", (key, spanish, english) => {
    const def = getShape(key)!;
    const id = key.replace(/\./g, "_");
    expect(tr(es, `shapes.shape_${id}`)).toBe(spanish);
    expect(tr(en, `shapes.shape_${id}`)).toBe(english);
    expect(def.label).toBe(english);
    expect(def.description).toBe(tr(en, `shapes.shapeHint_${id}`));
    expect(tr(es, `shapes.shapeHint_${id}`)).not.toBe(def.description);
  });

  it.each(NEW_SHAPES)("%s is searchable by its Spanish and English names", (key, spanish, english) => {
    const text = shapeText(es);
    expect(keysOf(shapesByLibrary(spanish, text))).toContain(key);
    expect(keysOf(shapesByLibrary(english, text))).toContain(key);
    expect(keysOf(shapesByLibrary(key, text))).toContain(key);
  });

  it("finds shapes by an accent-free Spanish query", () => {
    expect(keysOf(shapesByLibrary("aplicacion", shapeText(es)))).toContain("infra.application");
  });

  it("keeps the existing infra keys", () => {
    const keys = SHAPES.map((s) => s.key);
    for (const k of ["infra.server","infra.database","infra.cloud","infra.user","infra.laptop","infra.mobile","infra.globe","infra.queue","infra.lock"]) expect(keys).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(NEW_SHAPES)("%s keeps a label strip under the drawing", (key) => {
    const def = getShape(key)!;
    const { w, h } = def.size;
    const box = def.text(w, h);
    expect(box.y + box.h).toBeCloseTo(h, 5);
    expect(box.y).toBeGreaterThan(h / 2);
    expect(def.outline(w, h)).not.toContain("NaN");
  });
});
