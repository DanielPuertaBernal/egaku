import { useI18n } from "../../i18n";
import type { ChartAttrs, ChartKind } from "../../format/types";
import { kindOption } from "./summary";

const KINDS: ChartKind[] = ["bar", "line", "area", "pie", "scatter"];

interface Props {
  attrs: ChartAttrs;
  onChange(patch: Partial<ChartAttrs>): void;
}

/** Kind, title, stacked and legend: the options every chart has, own data or linked. */
export function ChartOptions({ attrs, onChange }: Props) {
  const { t } = useI18n();
  const stackable = attrs.kind === "bar" || attrs.kind === "line" || attrs.kind === "area";
  return (
    <div className="chart-editor__row">
      <label className="chart-editor__field">
        <span>{t("chart.type")}</span>
        <select name="chart-kind" value={attrs.kind} onChange={(e) => onChange({ kind: e.target.value as ChartKind })}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {kindOption(k, t)}
            </option>
          ))}
        </select>
      </label>
      <label className="chart-editor__field chart-editor__field--grow">
        <span>{t("chart.title")}</span>
        <input
          type="text"
          name="chart-title"
          autoComplete="off"
          key={attrs.title}
          defaultValue={attrs.title}
          placeholder={t("chart.titlePlaceholder")}
          onBlur={(e) => e.target.value !== attrs.title && onChange({ title: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </label>
      <label className="chart-editor__check">
        <input
          type="checkbox"
          name="chart-stacked"
          checked={attrs.options.stacked}
          disabled={!stackable}
          onChange={(e) => onChange({ options: { ...attrs.options, stacked: e.target.checked } })}
        />
        {t("chart.stacked")}
      </label>
      <label className="chart-editor__check">
        <input
          type="checkbox"
          name="chart-legend"
          checked={attrs.options.legend}
          onChange={(e) => onChange({ options: { ...attrs.options, legend: e.target.checked } })}
        />
        {t("chart.legend")}
      </label>
    </div>
  );
}
