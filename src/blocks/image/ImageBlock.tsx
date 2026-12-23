import { Node, mergeAttributes } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { useState } from "react";

import { useSession } from "../../app/session";
import { useI18n } from "../../i18n";
import { assetUrl } from "../../format/api";
import type { ImageAttrs } from "../../format/types";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    imageBlock: {
      insertImage: (attrs: Pick<ImageAttrs, "assetId"> & Partial<ImageAttrs>) => ReturnType;
    };
  }
}

/** `image` node of docs/file-format.md: an image stored in the document's assets. */
export const ImageBlock = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      assetId: { default: null },
      alt: { default: "" },
      width: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "img[data-asset-id]", getAttrs: (el) => ({ assetId: el.getAttribute("data-asset-id") }) }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes({ "data-asset-id": HTMLAttributes.assetId, alt: HTMLAttributes.alt })];
  },

  addCommands() {
    return {
      insertImage:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { alt: "", width: null, ...attrs } }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

function ImageView({ node, selected }: ReactNodeViewProps) {
  const { sessionId } = useSession();
  const { t } = useI18n();
  const attrs = node.attrs as ImageAttrs;
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  return (
    <NodeViewWrapper className={`block image-block${selected ? " block--selected" : ""}`} data-drag-handle>
      <div className="block__frame">
        {failed || !attrs.assetId ? (
          <div className="image-block__missing">{t("app.imageMissing")}</div>
        ) : (
          <img
            src={assetUrl(sessionId, attrs.assetId)}
            alt={attrs.alt || t("app.imageAlt")}
            width={size?.width}
            height={size?.height}
            decoding="async"
            style={attrs.width ? { width: attrs.width } : undefined}
            draggable={false}
            onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}
