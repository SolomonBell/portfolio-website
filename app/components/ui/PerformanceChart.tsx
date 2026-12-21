"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  SERIES_META,
  axisRangeForData,
  formatAxisDate,
  formatPercent,
  formatTooltipDate,
  getMonthTicks,
  getTradingDayTicks,
  getYearTicks,
  type PerformancePoint,
  type RangeKey,
  type SeriesMetaList,
} from "../../lib/investing";

function ChartTooltip({
  active,
  payload,
  label,
  series,
}: {
  active?: boolean;
  payload?: { dataKey: string; value: number }[];
  label?: string;
  series: SeriesMetaList;
}) {
  if (!active || !payload?.length || !label) return null;

  const byKey = Object.fromEntries(payload.map((p) => [p.dataKey, p.value]));

  // Highest return first, lowest last, for this specific hovered date.
  // Array.prototype.sort is stable, so equal values keep SERIES_META's
  // original order (portfolio, S&P 500, Nasdaq-100) as the
  // deterministic tie-break, with no extra logic needed.
  const sortedSeries = [...series].sort(
    (a, b) => (byKey[b.key] ?? 0) - (byKey[a.key] ?? 0)
  );

  return (
    <div className="rounded-xl border border-white/10 bg-neutral-900/95 px-4 py-3 text-sm shadow-lg backdrop-blur">
      <p className="text-xs text-neutral-400">{formatTooltipDate(label)}</p>
      <div className="mt-2 space-y-1">
        {sortedSeries.map((s) => (
          <div key={s.key} className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: s.color }}
            />
            <span className="text-neutral-300">{s.label}</span>
            <span className="ml-auto font-medium text-white tabular-nums">
              {formatPercent(byKey[s.key] ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PerformanceChart({
  data,
  range,
  series = SERIES_META,
}: {
  data: PerformancePoint[];
  range: RangeKey;
  /** Line labels/colors: placeholder labels by default, or the live
   * "S&P 500 (SPY)" / "Nasdaq-100 (QQQ)" labels for real data. */
  series?: SeriesMetaList;
}) {
  // Each range has a fixed label unit; candidates come from that unit's
  // real calendar boundaries (trading day / month / year) so no
  // two ticks can ever collapse to the same label. The axis still thins
  // this list for width/collisions via `interval` below.
  const axisRange = axisRangeForData(data, range);
  const explicitTicks = useMemo(() => {
    if (axisRange === "5D" || axisRange === "1M") return getTradingDayTicks(data);
    if (axisRange === "6M" || axisRange === "YTD" || axisRange === "1Y") return getMonthTicks(data);
    return getYearTicks(data); // "5Y" | "Max"
  }, [data, axisRange]);

  // A young portfolio moves by fractions of a percent; whole-number labels
  // would print the same value several times.
  const values = data.flatMap((p) => [p.portfolio, p.spy, p.qqq]);
  const spread = Math.max(...values, 0) - Math.min(...values, 0);
  const axisDigits = spread < 1 ? 2 : spread < 5 ? 1 : 0;

  return (
    <div className="h-80 w-full sm:h-96 md:h-105">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid
            stroke="rgba(255,255,255,0.06)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => formatAxisDate(d, axisRange)}
            tick={{ fill: "#a3a3a3", fontSize: 12 }}
            axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
            tickLine={false}
            ticks={explicitTicks}
            interval="equidistantPreserveStart"
            minTickGap={40}
          />
          <YAxis
            tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v.toFixed(axisDigits)}%`}
            tick={{ fill: "#a3a3a3", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={axisDigits === 2 ? 56 : 48}
            domain={["auto", "auto"]}
          />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
          <Tooltip
            content={<ChartTooltip series={series} />}
            cursor={{ stroke: "rgba(255,255,255,0.2)" }}
            wrapperStyle={{ outline: "none" }}
            isAnimationActive={false}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={s.width}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
