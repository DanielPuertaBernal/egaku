import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useEffect, useId, useRef, useState } from "react";

import { useSession } from "../../app/session";
import type { ChartAttrs } from "../../format/types";
import "./chart.css";
import { ChartSummaryTable } from "./ChartSummaryTable";
import { DataEditor } from "./DataEditor";
import { echarts } from "./echarts-setup";
import { buildChartOption } from "./options";
import { chartLabel } from "./summary";

export function ChartView({ node, selected, updateAttributes }: ReactNodeViewProps) {
  const { readOnly } = useSession();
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
    chart.current?.setOption(buildChartOption(attrs), true);
  }, [attrs]);

  const open = editing && !readOnly;
  return (
    <NodeViewWrapper className={`block chart-block${selected ? " block--selected" : ""}`} data-drag-handle>
      <div className="block__frame">
        <div
          className="chart-block__canvas"
          ref={host}
          role="img"
          aria-label={chartLabel(attrs)}
        />
        <ChartSummaryTable attrs={attrs} locale={navigator.languages as string[]} />
        {!readOnly && (
          <div className="chart-block__bar" data-export-ignore contentEditable={false}>
            <button
              type="button"
              className="chart-block__toggle"
              aria-expanded={open}
              aria-controls={open ? editorId : undefined}
              onClick={() => setEditing((v) => !v)}
            >
              {open ? "Done" : "Edit data"}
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
