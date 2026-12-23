import { useState, type KeyboardEvent } from "react";

import { useI18n } from "../../i18n";
import type { ChartAttrs, SheetAttrs } from "../../format/types";
import { formatRange, parseRange } from "../sheet/engine";
import { computeLinkedTable } from "../sheet/link";
import { ChartOptions } from "./ChartOptions";

interface Props {
  /** DOM id, referenced by the toggle's `aria-controls`. */
  id: string;
  attrs: ChartAttrs;
  /** The source table; null when it is not in the document. */
  sheet: SheetAttrs | null;
  onChange(patch: Partial<ChartAttrs>): void;
  onGoToTable(): void;
}

/** Editor of a linked chart: the range and the options; the data itself lives in the table. */
export function LinkedEditor({ id, attrs, sheet, onChange, onGoToTable }: Props) {
  const { t } = useI18n();
  const source = attrs.source;
  const [error, setError] = useState<string | null>(null);
  if (!source) return null;

  const commit = (text: string) => {
    const parsed = parseRange(text.trim().toUpperCase().replace(/\$/g, ""));
    if (!parsed) return setError(t("chart.rangeInvalid"));
    const range = formatRange(parsed);
    if (range === source.range) return setError(null);
    const table = sheet ? computeLinkedTable(sheet, range) : null;
    if (!table) return setError(t("chart.rangeEmpty"));
    setError(null);
    onChange({ source: { ...source, range }, table });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    else if (e.key === "Escape") {
      e.currentTarget.value = source.range;
      setError(null);
      e.currentTarget.blur();
    }
  };

  return (
    <div id={id} className="chart-editor" role="group" aria-label={t("chart.editorLabel")} data-chart-editor data-export-ignore contentEditable={false}>
      <ChartOptions attrs={attrs} onChange={onChange} />
      <div className="chart-editor__row">
        <label className="chart-editor__field">
          <span>{t("chart.range")}</span>
          <input
            type="text"
            name="chart-range"
            autoComplete="off"
            spellCheck={false}
            key={source.range}
            defaultValue={source.range}
            aria-invalid={error !== null}
            aria-describedby={`${id}-range-note`}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </label>
        <button type="button" className="chart-editor__button" onClick={onGoToTable} disabled={!sheet}>
          {t("chart.goToTable")}
        </button>
      </div>
      <p id={`${id}-range-note`} className="chart-editor__hint" role={error ? "alert" : undefined}>
        {error ?? `${t("chart.linkedHint")} ${t("chart.rangeHint")}`}
      </p>
    </div>
  );
}
