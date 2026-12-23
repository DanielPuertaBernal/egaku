import { describe, expect, it } from "vitest";

import { createTranslator } from "../../i18n/core";
import { catalog } from "../../i18n/messages";
import { shapeText } from "../shapeText";
import { classSections, getShape, shapesByLibrary } from "../shapes";
import { ER } from "./er";

const es = shapeText(createTranslator(catalog, "es"));
const en = shapeText(createTranslator(catalog, "en"));
const keysOf = (r: ReturnType<typeof shapesByLibrary>) => r.flatMap((g) => g.shapes.map((s) => s.key));

const SHAPES: Record<string, [string, string]> = {
  "er.entity": ["Entity", "Entidad"],
  "er.weakEntity": ["Weak entity", "Entidad débil"],
  "er.relationship": ["Relationship", "Relación"],
  "er.identifyingRelationship": ["Identifying relationship", "Relación identificadora"],
  "er.attribute": ["Attribute", "Atributo"],
  "er.keyAttribute": ["Key attribute", "Atributo clave"],
  "er.multivaluedAttribute": ["Multivalued attribute", "Atributo multivaluado"],
  "er.derivedAttribute": ["Derived attribute", "Atributo derivado"],
  "er.table": ["Table", "Tabla"],
  "er.view": ["View", "Vista"],
};

describe("entity-relationship library", () => {
  it("declares every shape", () => {
    expect(ER.map((d) => d.key).sort()).toEqual(Object.keys(SHAPES).sort());
  });

  it.each(Object.entries(SHAPES))("%s is searchable by its English and Spanish names", (key, [english, spanish]) => {
    expect(en.label(getShape(key)!)).toBe(english);
    expect(es.label(getShape(key)!)).toBe(spanish);
    expect(keysOf(shapesByLibrary(english, en))).toContain(key);
    expect(keysOf(shapesByLibrary(spanish, es))).toContain(key);
    expect(shapesByLibrary("Entidad-relación", es).flatMap((g) => g.shapes.map((s) => s.key))).toContain(key);
  });

  it.each([
    ["er.entity", "Entity", 2],
    ["er.table", "table_name", 2],
    ["er.view", "«view»", 2],
  ])("%s is a compartment shape that starts with its header", (key, header, sections) => {
    const def = getShape(key)!;
    expect(def.compartments).toBe(true);
    const parts = classSections(def.defaultText!);
    expect(parts).toHaveLength(sections);
    expect(parts[0]).toContain(header);
  });

  it("starts a new entity with a key and an attribute", () => {
    expect(getShape("er.entity")!.defaultText).toBe("Entity\n---\nid PK\nname");
  });

  it("draws the double shapes with an inner outline", () => {
    for (const key of ["er.weakEntity", "er.identifyingRelationship", "er.multivaluedAttribute", "er.derivedAttribute"]) {
      expect(getShape(key)!.details!(120, 90).length).toBeGreaterThan(0);
    }
  });
});
