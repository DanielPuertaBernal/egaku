import type { AnyExtension } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";

import { ChartBlock } from "../blocks/chart";
import { DiagramBlock } from "../blocks/diagram";
import { ImageBlock } from "../blocks/image/ImageBlock";

export function createExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      link: { openOnClick: false, autolink: true },
    }),
    Placeholder.configure({ placeholder: "Start writing, or paste an image" }),
    ImageBlock,
    DiagramBlock,
    ChartBlock,
  ];
}
