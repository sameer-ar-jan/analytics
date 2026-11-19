"use client";

import React, { useMemo, useState } from "react";
import { DASHBOARD_GAMES } from "./dashboard-data";
import { getReportRows, getReportFields, REPORT_GRAPH_TYPE, REPORT_CHART_TYPES, REPORT_CHART_LABELS, SUMMARY_CHART_TYPES } from "./report-graph-data";
import WidgetRenderer from "./WidgetRenderer";
import styles from "./dashboard.module.css";

export default function ReportGraphBuilder({ reportData, dateRange, loading, onAdd }) {
  const [scope, setScope] = useState("overall");
  const [xField, setXField] = useState("");
  const [fields, setFields] = useState([]);
  const [chartType, setChartType] = useState("line");
  const [aggregation, setAggregation] = useState("average");
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [added, setAdded] = useState(false);
  const rows = getReportRows(reportData, scope);
  const available = useMemo(() => getReportFields(rows), [rows]);
  const selected = fields.filter((field) => available.includes(field));
  const scatter = chartType === "scatter";
  const validXAxis = !scatter || available.includes(xField);
  const canAdd = selected.length > 0 && validXAxis && !loading;
  const sourceName = scope === "overall" ? "Overall" : DASHBOARD_GAMES.find((game) => game.id === scope)?.name;
  const widget = { type: REPORT_GRAPH_TYPE, kind: "chart", engine: "d3", scope, xField: scatter ? xField : "Install_time", fields: selected, chartType, aggregation, title: title.trim() || `${sourceName} · ${scatter ? `${xField} vs ` : ""}${selected.join(", ")}` };

  return (
    <details className={styles.reportBuilder}>
      <summary>Create a report graph</summary>
      <p>Choose daily metrics from Overall or a game report. Graphs follow the dashboard date range and keep their selected source.</p>
      <form onSubmit={(event) => { event.preventDefault(); if (!canAdd) return; onAdd(widget); setAdded(true); }} onChange={() => setAdded(false)}>
        <div className={styles.reportControls}>
          <label>Report source<select value={scope} onChange={(event) => { setScope(event.target.value); setFields([]); setXField(""); }}><option value="overall">Overall · All games</option>{DASHBOARD_GAMES.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}</select></label>
          <label>Chart type<select value={chartType} onChange={(event) => setChartType(event.target.value)}>{REPORT_CHART_TYPES.map((type) => <option key={type} value={type}>{REPORT_CHART_LABELS[type]}</option>)}</select></label>
          {!SUMMARY_CHART_TYPES.includes(chartType) && chartType !== "heatmap" && <label>X-axis<select aria-label="X-axis" value={scatter ? xField : "Install_time"} onChange={(event) => setXField(event.target.value)} disabled={loading || !scatter}>
            {scatter ? <><option value="">Choose X-axis metric</option>{available.map((field) => <option key={field} value={field}>{field}</option>)}</> : <option value="Install_time">Report date</option>}
          </select></label>}
          <label>Aggregation<select value={aggregation} onChange={(event) => setAggregation(event.target.value)}><option value="average">Average</option><option value="sum">Sum</option></select></label>
          <label>Graph title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Automatic title" /></label>
        </div>
        <p>Average preserves daily rates such as CPI and retention. Use Sum for additive values when a date has multiple rows. Selected metrics share one scale. Numeric X and Y metrics can be chosen independently in a scatter chart.</p>
        {scatter && <p>Choose an X-axis metric and one or more Y-axis metrics below. Each point pairs values from the same report rows, aggregated per date.</p>}
        {SUMMARY_CHART_TYPES.includes(chartType) && <p>Compares each metric’s {aggregation === "average" ? "average daily value" : "total"} over the selected period. Only positive values are shown; choose metrics with matching units.</p>}
        {(chartType === "stacked-bar" || chartType === "stacked-area") && <p>Stacks the selected metrics by date. Choose additive metrics with matching units.</p>}
        <label className={styles.reportSearch}>Search metrics<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Revenue, retention, media source…" /></label>
        <fieldset className={styles.reportFields} disabled={loading}>
          <legend>{SUMMARY_CHART_TYPES.includes(chartType) || chartType === "heatmap" ? "Metrics" : "Y-axis metrics"} ({selected.length} selected)</legend>
          {available.filter((field) => field.toLowerCase().includes(search.toLowerCase())).map((field) => <label key={field}><input type="checkbox" checked={selected.includes(field)} onChange={(event) => setFields(event.target.checked ? [...fields, field] : fields.filter((item) => item !== field))} />{field}</label>)}
          {!available.length && <p role="status">{loading ? "Loading report metrics…" : "No numeric metrics available for this report."}</p>}
        </fieldset>
        {selected.length > 0 && validXAxis && <div className={styles.reportPreview}><WidgetRenderer widget={widget} rows={rows} dateRange={dateRange} loading={loading} /></div>}
        <button type="submit" disabled={!canAdd}>Add graph to dashboard</button>
        {added && <span role="status"> Graph added to your dashboard.</span>}
      </form>
    </details>
  );
}
