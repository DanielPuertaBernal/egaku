import { describe, expect, it } from "vitest";

import { createTranslator } from "../../i18n/core";
import { catalog } from "../../i18n/messages";
import { shapeText } from "../shapeText";
import { classSections, getShape, shapesByLibrary } from "../shapes";
import { UML } from "./uml";

const es = shapeText(createTranslator(catalog, "es"));
const en = shapeText(createTranslator(catalog, "en"));
const keysOf = (r: ReturnType<typeof shapesByLibrary>) => r.flatMap((g) => g.shapes.map((s) => s.key));

const OLD = ["uml.class", "uml.actor", "uml.note", "uml.package", "uml.component", "uml.useCase", "uml.interface"];

const NEW: Record<string, [string, string]> = {
  "uml.interfaceClass": ["Interface class", "Clase interfaz"],
  "uml.enumeration": ["Enumeration", "Enumeración"],
  "uml.abstractClass": ["Abstract class", "Clase abstracta"],
  "uml.object": ["Object", "Objeto"],
  "uml.initial": ["Initial node", "Nodo inicial"],
  "uml.final": ["Final node", "Nodo final"],
  "uml.action": ["Action", "Acción"],
  "uml.decision": ["Decision", "Decisión"],
  "uml.forkJoin": ["Fork or join", "Bifurcación o unión"],
  "uml.swimlane": ["Swimlane", "Calle"],
  "uml.sendSignal": ["Send signal", "Enviar señal"],
  "uml.receiveSignal": ["Receive signal", "Recibir señal"],
  "uml.state": ["State", "Estado"],
  "uml.lifeline": ["Lifeline", "Línea de vida"],
  "uml.activation": ["Activation", "Activación"],
  "uml.fragment": ["Combined fragment", "Fragmento combinado"],
  "uml.systemBoundary": ["System boundary", "Límite del sistema"],
  "uml.node": ["Node", "Nodo"],
  "uml.artifact": ["Artifact", "Artefacto"],
};

describe("UML library", () => {
  it("keeps every original key and adds the new figures", () => {
    const keys = UML.map((d) => d.key);
    for (const k of [...OLD, ...Object.keys(NEW)]) expect(keys).toContain(k);
  });

  it.each(Object.entries(NEW))("%s is searchable by its English and Spanish names", (key, [english, spanish]) => {
    expect(en.label(getShape(key)!)).toBe(english);
    expect(es.label(getShape(key)!)).toBe(spanish);
    expect(keysOf(shapesByLibrary(english, en))).toContain(key);
    expect(keysOf(shapesByLibrary(spanish, es))).toContain(key);
    expect(keysOf(shapesByLibrary(spanish.toLowerCase(), es))).toContain(key);
  });

  it.each([
    ["uml.interfaceClass", 2, "«interface»"],
    ["uml.enumeration", 2, "«enumeration»"],
    ["uml.abstractClass", 3, "{abstract}"],
    ["uml.object", 2, "object: Class"],
    ["uml.state", 2, "State"],
  ])("%s starts with %i compartments", (key, sections, marker) => {
    const def = getShape(key)!;
    expect(def.compartments).toBe(true);
    const parts = classSections(def.defaultText!);
    expect(parts).toHaveLength(sections);
    expect(parts[0]).toContain(marker);
  });

  it("gives the lanes, tags and titles a text box inside their header", () => {
    for (const key of ["uml.swimlane", "uml.fragment", "uml.systemBoundary", "uml.lifeline"]) {
      const t = getShape(key)!.text(200, 200);
      expect(t.y).toBe(0);
      expect(t.h).toBeLessThan(60);
    }
  });
});
