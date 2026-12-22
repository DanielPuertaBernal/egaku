// The app imports only these names from the diagram block.
import { ulid } from "ulid";

import type { DiagramAttrs } from "../../format/types";

export { DiagramBlock } from "./DiagramBlock";

/** Attributes for a newly inserted diagram block. */
export function createDiagramAttrs(): DiagramAttrs {
  return { id: `dgm_${ulid()}`, width: null };
}
