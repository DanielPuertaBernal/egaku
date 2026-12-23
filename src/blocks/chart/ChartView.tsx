import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useEffect, useId, useRef, useState } from "react";

import { useSession } from "../../app/session";
import { useI18n } from "../../i18n";
import type { ChartAttrs } from "../../format/types";
import "./chart.css";
import { ChartSummaryTable } from "./ChartSummaryTable";
import { DataEditor } from "./DataEditor";
import { echarts } from "./echarts-setup";
import { buildChartOption } from "./options";
import { chartLabel } from "./summary";

export function ChartView({ node, selected, updateAttributes }: ReactNodeViewProps) {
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

  const open = editing && !readOnly;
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
        {!readOnly && (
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
        {open && (
          <DataEditor id={editorId} attrs={attrs} onChange={(patch) => updateAttributes(patch)} />
        )}
      </div>
    </NodeViewWrapper>
  );
}
