import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { useSession } from "../../app/session";
import { useI18n } from "../../i18n";
import type { ChartAttrs, SheetAttrs } from "../../format/types";
import "./chart.css";
import { ChartSummaryTable } from "./ChartSummaryTable";
import { DataEditor } from "./DataEditor";
import { LinkedEditor } from "./LinkedEditor";
import { echarts } from "./echarts-setup";
import { buildChartOption } from "./options";
import { chartLabel } from "./summary";
import { findSheet } from "../sheet/link";

/** The source table's attributes while it is in the document, else null. Follows every transaction. */
function useSourceSheet(editor: Editor, sheetId: string | undefined): SheetAttrs | null {
  const subscribe = (notify: () => void) => {
    editor.on("transaction", notify);
    return () => void editor.off("transaction", notify);
  };
  return useSyncExternalStore(subscribe, () =>
    sheetId ? ((findSheet(editor.state.doc, sheetId)?.node.attrs as SheetAttrs | undefined) ?? null) : null,
  );
}

/** Selects the table and brings it into view. */
function goToTable(editor: Editor, sheetId: string): void {
  const found = findSheet(editor.state.doc, sheetId);
  if (!found) return;
  editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, found.pos)).scrollIntoView());
  const dom = editor.view.nodeDOM(found.pos);
  if (dom instanceof HTMLElement) dom.scrollIntoView?.({ block: "center", behavior: "smooth" });
  editor.view.focus();
}

export function ChartView({ node, selected, updateAttributes, editor }: ReactNodeViewProps) {
  const { readOnly } = useSession();
  const { t, locale } = useI18n();
  const attrs = node.attrs as ChartAttrs;
  const editorId = useId();
  const [editing, setEditing] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const instance = echarts.init(el, null, { renderer: "svg" });
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(buildChartOption(attrs, locale), true);
  }, [attrs, locale]);

  const source = attrs.source ?? null;
  const sheet = useSourceSheet(editor, source?.sheetId);
  const lost = source !== null && sheet === null;
  const open = editing && !readOnly && !lost;
  return (
    <NodeViewWrapper className={`block chart-block${selected ? " block--selected" : ""}`} data-drag-handle>
      <div className="block__frame">
        <div
          className="chart-block__canvas"
          ref={host}
          role="img"
          aria-label={chartLabel(attrs, t)}
        />
        <ChartSummaryTable attrs={attrs} locale={locale} />
        {source && sheet && (
          <p className="chart-block__source">
            {sheet.name
              ? t("chart.linkedFrom", { name: sheet.name, range: source.range })
              : t("chart.linkedFromUnnamed", { range: source.range })}
          </p>
        )}
        {lost && (
          <div className="chart-block__lost" role="status" data-export-ignore contentEditable={false}>
            <span>{t("chart.sourceLost")}</span>
            {!readOnly && (
              <button type="button" className="chart-editor__button" onClick={() => updateAttributes({ source: null })}>
                {t("chart.useAsOwnData")}
              </button>
            )}
          </div>
        )}
        {!readOnly && !lost && (
          <div className="chart-block__bar" data-export-ignore contentEditable={false}>
            <button
              type="button"
              className="chart-block__toggle"
              aria-expanded={open}
              aria-controls={open ? editorId : undefined}
              onClick={() => setEditing((v) => !v)}
            >
              {open ? t("chart.done") : t("chart.editData")}
            </button>
          </div>
        )}
        {open && source && (
          <LinkedEditor
            id={editorId}
            attrs={attrs}
            sheet={sheet}
            onChange={(patch) => updateAttributes(patch)}
            onGoToTable={() => goToTable(editor, source.sheetId)}
          />
        )}
        {open && !source && (
          <DataEditor id={editorId} attrs={attrs} onChange={(patch) => updateAttributes(patch)} />
        )}
      </div>
    </NodeViewWrapper>
  );
}
