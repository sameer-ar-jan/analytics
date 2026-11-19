import { filterDashboardRows } from "./dashboard-data.js";
import { getReportDay } from "../Charts/chartDates.js";

export const REPORT_GRAPH_TYPE = "report-graph";
export const REPORT_CHART_LABELS = {
  scatter: "Scatter · metric vs metric",
  line: "Line", bar: "Grouped bar", area: "Area",
  "stacked-bar": "Stacked bar", "stacked-area": "Stacked area",
  pie: "Pie", donut: "Donut", treemap: "Treemap",
  heatmap: "Heatmap", "category-bar": "Metric comparison",
};
export const REPORT_CHART_TYPES = Object.keys(REPORT_CHART_LABELS);
export const SUMMARY_CHART_TYPES = ["pie", "donut", "treemap", "category-bar"];
export function getReportRows(reportData, scope) {
  const rows = scope === "overall" ? reportData?.rows : reportData?.games?.[scope];
  return Array.isArray(rows) ? rows : [];
}
const numericValue = (value) =>
  (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
  Number.isFinite(Number(value)) ? Number(value) : null;

export function getReportFields(rows) {
  const fields = new Set();
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (!/^(id|game|game_id|Install_time|date|geo|country|platform)$/i.test(key) && numericValue(value) !== null) fields.add(key);
    }
  }
  return [...fields].sort((a, b) => a.localeCompare(b));
}

export function isReportGraph(widget) {
  return widget?.type === REPORT_GRAPH_TYPE && widget.kind === "chart" &&
    typeof widget.scope === "string" && Array.isArray(widget.fields) &&
    widget.fields.length > 0 && widget.fields.every((field) => typeof field === "string") &&
    (widget.chartType !== "scatter" || (typeof widget.xField === "string" && widget.xField.length > 0)) &&
    REPORT_CHART_TYPES.includes(widget.chartType) && ["sum", "average"].includes(widget.aggregation);
}

export function buildReportSeries(rows, fields, period, aggregation = "average") {
  const buckets = new Map();
  for (const row of filterDashboardRows(rows, period)) {
    const date = getReportDay(row.Install_time);
    for (const field of fields) {
      const value = numericValue(row[field]);
      if (value === null) continue;
      const key = JSON.stringify([date, field]);
      const bucket = buckets.get(key) || { date: new Date(date), category: field, value: 0, count: 0 };
      bucket.value += value;
      bucket.count += 1;
      buckets.set(key, bucket);
    }
  }
  return [...buckets.values()].sort((a, b) => a.date - b.date).map(({ count, ...point }) => ({
    ...point, value: aggregation === "average" ? point.value / count : point.value,
  }));
}

// Summary charts compare one value per metric across the selected period.
export function buildReportChartData(rows, widget, period) {
  if (widget.chartType === "scatter") return buildReportScatter(rows, widget, period);
  const series = buildReportSeries(rows, widget.fields, period, widget.aggregation);
  if (!SUMMARY_CHART_TYPES.includes(widget.chartType)) return series;
  const groups = new Map();
  for (const point of series) {
    const group = groups.get(point.category) || { category: point.category, value: 0, count: 0 };
    group.value += point.value;
    group.count += 1;
    groups.set(point.category, group);
  }
  return [...groups.values()].map(({ count, ...point }) => ({
    ...point,
    value: widget.aggregation === "average" ? point.value / count : point.value,
  })).filter((point) => point.value > 0);
}

// Pair measurements from the same row before aggregating each date.
export function buildReportScatter(rows, widget, period) {
  const buckets = new Map();
  for (const row of filterDashboardRows(rows, period)) {
    const x = numericValue(row[widget.xField]);
    if (x === null) continue;
    const timestamp = getReportDay(row.Install_time);
    for (const field of widget.fields) {
      const y = numericValue(row[field]);
      if (y === null) continue;
      const key = JSON.stringify([timestamp, field]);
      const bucket = buckets.get(key) || { date: new Date(timestamp), category: field, x: 0, y: 0, count: 0 };
      bucket.x += x;
      bucket.y += y;
      bucket.count += 1;
      buckets.set(key, bucket);
    }
  }
  return [...buckets.values()].sort((a, b) => a.date - b.date).map(({ count, ...point }) => ({
    ...point,
    x: widget.aggregation === "average" ? point.x / count : point.x,
    y: widget.aggregation === "average" ? point.y / count : point.y,
  }));
}
