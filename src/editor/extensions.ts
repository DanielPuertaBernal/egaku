import type { AnyExtension } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";

import { ChartBlock } from "../blocks/chart";
import { DiagramBlock } from "../blocks/diagram";
import { getI18n } from "../i18n";
import { ImageBlock } from "../blocks/image/ImageBlock";

export function createExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      link: { openOnClick: false, autolink: true },
    }),
    // A function, so the text follows the language without recreating the editor.
    Placeholder.configure({ placeholder: () => getI18n().t("app.placeholder") }),
    ImageBlock,
    DiagramBlock,
    ChartBlock,
  ];
}
