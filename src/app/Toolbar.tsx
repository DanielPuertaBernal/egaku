import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { ReactNode } from "react";

import { createChartAttrs } from "../blocks/chart";
import { createDiagramAttrs } from "../blocks/diagram";
import { createSheetAttrs } from "../blocks/sheet";
import { insertBlock } from "../editor/insertBlock";
import { useI18n } from "../i18n";
import { ExportMenu, type ExportKind } from "./ExportMenu";
import { SettingsMenu } from "./SettingsMenu";

interface ToolbarProps {
  editor: Editor | null;
  name: string;
  dirty: boolean;
  readOnly: boolean;
  onNew(): void;
  onOpen(): void;
  onSave(): void;
  onInsertImage(): void;
  onExport(kind: ExportKind): void;
}

export function Toolbar(props: ToolbarProps) {
  const { editor, name, dirty, readOnly } = props;
  const { t } = useI18n();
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
      <div className="toolbar__doc">
        <div className="toolbar__title">
          <span
            className={`seal ${dirty ? "seal--dirty" : "seal--saved"}`}
            role="img"
            aria-label={dirty ? t("app.unsaved") : t("app.saved")}
            title={dirty ? t("app.unsaved") : t("app.saved")}
            translate="no"
          >
            描
          </span>
          <span className="toolbar__name" title={name}>{name}</span>
          {readOnly && <span className="toolbar__note">{t("app.readOnly")}</span>}
        </div>

        <div className="toolbar__group" role="group" aria-label={t("app.groupFile")}>
          <Tool label={t("app.newTitle")} onClick={props.onNew}>{t("app.new")}</Tool>
          <Tool label={t("app.openTitle")} onClick={props.onOpen}>{t("app.open")}</Tool>
          <Tool label={t("app.saveTitle")} onClick={props.onSave} disabled={readOnly}>{t("app.save")}</Tool>
        </div>

        <div className="toolbar__divider" aria-hidden="true" />

        <div className="toolbar__group" role="group" aria-label={t("app.groupHistory")}>
          <Tool label={t("app.undo")} onClick={run((e) => e.chain().focus().undo().run())} disabled={!editable || !marks?.canUndo}>↶</Tool>
          <Tool label={t("app.redo")} onClick={run((e) => e.chain().focus().redo().run())} disabled={!editable || !marks?.canRedo}>↷</Tool>
        </div>
      </div>

      <div className="toolbar__edit">
        <div className="toolbar__group" role="group" aria-label={t("app.groupFormatting")}>
          <Mark label={t("app.heading1")} active={marks?.h1} disabled={!editable} onClick={run((e) => e.chain().focus().toggleHeading({ level: 1 }).run())}>H1</Mark>
          <Mark label={t("app.heading2")} active={marks?.h2} disabled={!editable} onClick={run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}>H2</Mark>
          <Mark label={t("app.bold")} active={marks?.bold} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBold().run())}><b>B</b></Mark>
          <Mark label={t("app.italic")} active={marks?.italic} disabled={!editable} onClick={run((e) => e.chain().focus().toggleItalic().run())}><i>I</i></Mark>
          <Mark label={t("app.underline")} active={marks?.underline} disabled={!editable} onClick={run((e) => e.chain().focus().toggleUnderline().run())}><u>U</u></Mark>
          <Mark label={t("app.strike")} active={marks?.strike} disabled={!editable} onClick={run((e) => e.chain().focus().toggleStrike().run())}><s>S</s></Mark>
          <Mark label={t("app.inlineCode")} active={marks?.code} disabled={!editable} onClick={run((e) => e.chain().focus().toggleCode().run())}>{"<>"}</Mark>
        </div>

        <div className="toolbar__divider" aria-hidden="true" />

        <div className="toolbar__group" role="group" aria-label={t("app.groupBlocks")}>
          <Mark label={t("app.bulletList")} active={marks?.bullet} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBulletList().run())}>•</Mark>
          <Mark label={t("app.orderedList")} active={marks?.ordered} disabled={!editable} onClick={run((e) => e.chain().focus().toggleOrderedList().run())}>1.</Mark>
          <Mark label={t("app.quote")} active={marks?.quote} disabled={!editable} onClick={run((e) => e.chain().focus().toggleBlockquote().run())}>“</Mark>
          <Mark label={t("app.codeBlock")} active={marks?.codeBlock} disabled={!editable} onClick={run((e) => e.chain().focus().toggleCodeBlock().run())}>{"{}"}</Mark>
        </div>

        <div className="toolbar__divider" aria-hidden="true" />

        <div className="toolbar__group" role="group" aria-label={t("app.groupInsert")}>
          <Tool label={t("app.imageTitle")} onClick={props.onInsertImage} disabled={!editable}>{t("app.image")}</Tool>
          <Tool
            label={t("app.diagramTitle")}
            disabled={!editable}
            onClick={run((e) => insertBlock(e, { type: "diagram", attrs: createDiagramAttrs() }))}
          >
            {t("app.diagram")}
          </Tool>
          <Tool
            label={t("app.chartTitle")}
            disabled={!editable}
            onClick={run((e) => insertBlock(e, { type: "chart", attrs: createChartAttrs() }))}
          >
            {t("app.chart")}
          </Tool>
          <Tool
            label={t("app.tableTitle")}
            disabled={!editable}
            onClick={run((e) => insertBlock(e, { type: "sheet", attrs: createSheetAttrs(e) }))}
          >
            {t("app.table")}
          </Tool>
        </div>
      </div>

      <div className="toolbar__end">
        <ExportMenu disabled={!editor} onExport={props.onExport} />
        <SettingsMenu />
      </div>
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
      <span className="tool__mark" aria-hidden="true">{props.children}</span>
    </button>
  );
}
