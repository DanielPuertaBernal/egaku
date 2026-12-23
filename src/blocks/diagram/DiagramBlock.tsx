import { Node } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { useRef, useState } from "react";

import { useSession } from "../../app/session";
import { CanvasEditor } from "../../canvas/CanvasEditor";
import { previewUrl } from "../../format/api";
import { useI18n } from "../../i18n";
import type { DiagramAttrs } from "../../format/types";
import "./diagram.css";

/** `diagram` node of docs/file-format.md: the block shows the cached SVG preview. */
export const DiagramBlock = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return { id: { default: null }, width: { default: null } };
  },

  parseHTML() {
    return [{ tag: "div[data-diagram-id]", getAttrs: (el) => ({ id: el.getAttribute("data-diagram-id") }) }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-diagram-id": HTMLAttributes.id }, "Diagram"];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DiagramView);
  },
});

/** Forces the webview to reload a preview after a save. Data URLs carry their own content. */
function bustCache(url: string, version: number): string {
  return url.startsWith("data:") ? url : `${url}?v=${version}`;
}

type PreviewState = "loading" | "ready" | "empty";

function DiagramView({ node, selected }: ReactNodeViewProps) {
  const { sessionId, readOnly } = useSession();
  const { t } = useI18n();
  const attrs = node.attrs as DiagramAttrs;
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [preview, setPreview] = useState<PreviewState>("loading");
  const editRef = useRef<HTMLButtonElement>(null);

  const openEditor = () => {
    if (!readOnly && attrs.id) setOpen(true);
  };

  return (
    <NodeViewWrapper
      className={`block diagram-block${selected ? " block--selected" : ""}`}
      data-drag-handle
      onDoubleClick={openEditor}
    >
      <div className="block__frame diagram-block__frame">
        {preview === "empty" ? (
          <div className="diagram-block__empty" data-export-ignore>
            <strong>{t("canvas.blockEmptyTitle")}</strong>
            <span>{readOnly ? t("canvas.blockEmptyReadOnly") : t("canvas.blockEmptyEditable")}</span>
          </div>
        ) : (
          <img
            src={bustCache(previewUrl(sessionId, attrs.id), version)}
            alt={t("canvas.blockPreviewAlt")}
            style={attrs.width ? { width: attrs.width } : undefined}
            draggable={false}
            onLoad={() => setPreview("ready")}
            onError={() => setPreview("empty")}
          />
        )}
        {!readOnly && (
          <button
            ref={editRef}
            type="button"
            className="diagram-block__edit"
            data-export-ignore
            onClick={openEditor}
          >
            {t("canvas.blockEdit")}
          </button>
        )}
      </div>
      {open && (
        <CanvasEditor
          diagramId={attrs.id}
          onClose={(saved) => {
            setOpen(false);
            if (saved) {
              setPreview("loading");
              setVersion((v) => v + 1);
            }
            requestAnimationFrame(() => editRef.current?.focus());
          }}
        />
      )}
    </NodeViewWrapper>
  );
}
