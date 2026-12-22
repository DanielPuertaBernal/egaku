import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { createChartAttrs } from "../blocks/chart";
import { createDiagramAttrs } from "../blocks/diagram";
import { insertBlock } from "../editor/insertBlock";

interface ToolbarProps {
  editor: Editor | null;
  name: string;
  dirty: boolean;
  readOnly: boolean;
  onNew(): void;
  onOpen(): void;
  onSave(): void;
  onInsertImage(): void;
  onExport(kind: "markdown" | "pdf" | "png"): void;
}

export function Toolbar(props: ToolbarProps) {
  const { editor, name, dirty, readOnly } = props;
  const editable = !!editor && !readOnly;
  const marks = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            h1: e.isActive("heading", { level: 1 }),
            h2: e.isActive("heading", { level: 2 }),
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            code: e.isActive("code"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            codeBlock: e.isActive("codeBlock"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  const run = (action: (e: Editor) => void) => () => {
    if (editor) action(editor);
  };

  return (
    <header className="toolbar">
      <div className="toolbar__title">
        <span
          className={`seal ${dirty ? "seal--dirty" : "seal--saved"}`}
          role="img"
          aria-label={dirty ? "Unsaved changes" : "Saved"}
          title={dirty ? "Unsaved changes" : "Saved"}
        >
          描
        </span>
        <span className="toolbar__name">{name}</span>
        {readOnly && <span className="toolbar__note">Read-only</span>}
      </div>

      <div className="toolbar__group">
        <Tool label="New document (Ctrl+N)" onClick={props.onNew}>New</Tool>
        <Tool label="Open a document (Ctrl+O)" onClick={props.onOpen}>Open</Tool>
        <Tool label="Save (Ctrl+S)" onClick={props.onSave} disabled={readOnly}>Save</Tool>
      </div>

      <div className="toolbar__divider" />

      <div className="toolbar__group">
        <Tool label="Undo (Ctrl+Z)" onClick={run((e) => e.chain().focus().undo().run())} disabled={!editable || !marks?.canUndo}>↶</Tool>
        <Tool label="Redo (Ctrl+Shift+Z)" onClick={run((e) => e.chain().focus().redo().run())} disabled={!editable || !marks?.canRedo}>↷</Tool>
      </div>

      <div className="toolbar__divider" />

      <div className="toolbar__group">
        <Mark label="Heading 1" active={marks?.h1} disabled={!editable} onClick={run((e) => e.chain().focus().toggleHeading({ level: 1 }).run())}>H1</Mark>
        <Mark label="Heading 2" active={marks?.h2} disabled={!editable} onClick={run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}>H2</Mark>
        <Mark label="Bold (Ctrl+B)" active={marks?.bold} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBold().run())}><b>B</b></Mark>
        <Mark label="Italic (Ctrl+I)" active={marks?.italic} disabled={!editable} onClick={run((e) => e.chain().focus().toggleItalic().run())}><i>I</i></Mark>
        <Mark label="Underline (Ctrl+U)" active={marks?.underline} disabled={!editable} onClick={run((e) => e.chain().focus().toggleUnderline().run())}><u>U</u></Mark>
        <Mark label="Strikethrough" active={marks?.strike} disabled={!editable} onClick={run((e) => e.chain().focus().toggleStrike().run())}><s>S</s></Mark>
        <Mark label="Inline code" active={marks?.code} disabled={!editable} onClick={run((e) => e.chain().focus().toggleCode().run())}>{"<>"}</Mark>
      </div>

      <div className="toolbar__divider" />

      <div className="toolbar__group">
        <Mark label="Bulleted list" active={marks?.bullet} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBulletList().run())}>•</Mark>
        <Mark label="Numbered list" active={marks?.ordered} disabled={!editable} onClick={run((e) => e.chain().focus().toggleOrderedList().run())}>1.</Mark>
        <Mark label="Quote" active={marks?.quote} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBlockquote().run())}>“</Mark>
        <Mark label="Code block" active={marks?.codeBlock} disabled={!editable} onClick={run((e) => e.chain().focus().toggleCodeBlock().run())}>{"{}"}</Mark>
      </div>

      <div className="toolbar__divider" />

      <div className="toolbar__group">
        <Tool label="Insert an image from a file" onClick={props.onInsertImage} disabled={!editable}>Image</Tool>
        <Tool
          label="Insert a diagram"
          disabled={!editable}
          onClick={run((e) => insertBlock(e, { type: "diagram", attrs: createDiagramAttrs() }))}
        >
          Diagram
        </Tool>
        <Tool
          label="Insert a chart"
          disabled={!editable}
          onClick={run((e) => insertBlock(e, { type: "chart", attrs: createChartAttrs() }))}
        >
          Chart
        </Tool>
      </div>

      <div className="toolbar__spacer" />

      <ExportMenu disabled={!editor} onExport={props.onExport} />
    </header>
  );
}

function Tool(props: { label: string; onClick(): void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" className="tool" title={props.label} aria-label={props.label} onClick={props.onClick} disabled={props.disabled}>
      {props.children}
    </button>
  );
}

function Mark(props: { label: string; active?: boolean; onClick(): void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`tool${props.active ? " tool--active" : ""}`}
      title={props.label}
      aria-label={props.label}
      aria-pressed={!!props.active}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      <span className="tool__mark">{props.children}</span>
    </button>
  );
}

function ExportMenu({ disabled, onExport }: { disabled: boolean; onExport(kind: "markdown" | "pdf" | "png"): void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const choose = (kind: "markdown" | "pdf" | "png") => {
    setOpen(false);
    onExport(kind);
  };

  return (
    <div className="menu" ref={root}>
      <button type="button" className="tool" aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        Export
      </button>
      {open && (
        <ul className="menu__list" role="menu">
          <li role="none">
            <button type="button" role="menuitem" className="menu__item" onClick={() => choose("markdown")}>
              Markdown
              <span className="menu__hint">A .md file plus an assets folder</span>
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" className="menu__item" onClick={() => choose("pdf")}>
              PDF
              <span className="menu__hint">The whole document, in A4 pages</span>
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" className="menu__item" onClick={() => choose("png")}>
              Image (PNG)
              <span className="menu__hint">The whole document as one long image</span>
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
