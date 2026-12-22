import { createElement, type ReactNode } from "react";

import type { SvgNode } from "./scene";

const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** Renders the shared scene description as React elements. */
export function SvgTree({ nodes }: { nodes: SvgNode[] }) {
  return <>{nodes.map((n, i) => renderNode(n, i))}</>;
}

function renderNode(n: SvgNode | string, key: number): ReactNode {
  if (typeof n === "string") return n;
  const props: Record<string, unknown> = { key };
  for (const [name, value] of Object.entries(n.attrs)) {
    props[name.startsWith("data-") ? name : camel(name)] = value;
  }
  return createElement(n.tag, props, ...(n.children ?? []).map(renderNode));
}
