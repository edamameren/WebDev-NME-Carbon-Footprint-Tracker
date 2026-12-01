import { useState } from 'react';
import type { HabitLog } from '../types/footprint';
import './WeeklyEmissionsChart.css';

interface WeeklyTotal {
  weekStart: string;
  totalKg: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_HEIGHT = 300;
const PLOT_TOP = 18;
const PLOT_BOTTOM = 246;
const Y_AXIS_WIDTH = 58;
const CHART_MIN_WIDTH = 720;

function getWeekStart(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return null;
  }

  parsedDate.setUTCDate(parsedDate.getUTCDate() - ((parsedDate.getUTCDay() + 6) % 7));
  return parsedDate.toISOString().slice(0, 10);
}

function addWeek(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 7);
  return date.toISOString().slice(0, 10);
}

function buildWeeklyTotals(logs: HabitLog[], currentWeekStart: string): WeeklyTotal[] {
  const totalsByWeek = new Map<string, number>();
  let firstWeek = currentWeekStart;

  for (const log of logs) {
    const weekStart = getWeekStart(log.date);
    if (!weekStart || weekStart > currentWeekStart || !Number.isFinite(log.co2Kg)) continue;

    totalsByWeek.set(weekStart, (totalsByWeek.get(weekStart) ?? 0) + log.co2Kg);
    if (weekStart < firstWeek) firstWeek = weekStart;
  }

  const totals: WeeklyTotal[] = [];
  for (let weekStart = firstWeek; weekStart <= currentWeekStart; weekStart = addWeek(weekStart)) {
    totals.push({ weekStart, totalKg: totalsByWeek.get(weekStart) ?? 0 });
  }
  return totals;
}

function formatWeekLabel(weekStart: string): string {
  const month = Number(weekStart.slice(5, 7)) - 1;
  const day = Number(weekStart.slice(8, 10));
  return `${MONTHS[month]} ${day}`;
}

export function WeeklyEmissionsChart({ logs }: { logs: HabitLog[] }) {
  const [currentWeekStart] = useState(() => {
    const today = new Date().toISOString().slice(0, 10);
    return getWeekStart(today) ?? today;
  });
  const weeklyTotals = buildWeeklyTotals(logs, currentWeekStart);

  if (logs.length === 0) {
    return <p className="empty-state">Log a habit to see your weekly emissions over time.</p>;
  }

  const highestTotal = Math.max(0, ...weeklyTotals.map(({ totalKg }) => totalKg));
  const yAxisMax = Math.max(50, Math.ceil(highestTotal / 50) * 50);
  const tickStep = Math.max(50, Math.ceil(yAxisMax / 5 / 50) * 50);
  const yTicks: number[] = [];
  for (let tick = 0; tick < yAxisMax; tick += tickStep) yTicks.push(tick);
  yTicks.push(yAxisMax);

  const chartWidth = Math.max(CHART_MIN_WIDTH, Y_AXIS_WIDTH + weeklyTotals.length * 72 + 20);
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;
  const plotWidth = chartWidth - Y_AXIS_WIDTH - 20;
  const slotWidth = plotWidth / weeklyTotals.length;
  const barWidth = Math.min(38, slotWidth * 0.62);
  const scaleDescription = `0 to ${yAxisMax} kg CO₂e`;

  return (
    <div className="weekly-emissions-chart">
      <div className="weekly-emissions-chart__summary">
        <p>Weeks run Monday through Sunday; the current week includes entries logged so far.</p>
        <p>Y-axis scale: {scaleDescription}</p>
      </div>
      <div
        className="weekly-emissions-chart__scroll"
        role="region"
        aria-label="Weekly emissions chart; scroll horizontally to view all weeks"
        tabIndex={0}
      >
        <svg
          className="weekly-emissions-chart__svg"
          width={chartWidth}
          height={CHART_HEIGHT}
          viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`Weekly emissions from ${weeklyTotals.length} weeks, measured in kg CO₂e. The y-axis runs from 0 to ${yAxisMax} kg.`}
        >
          {yTicks.map((tick) => {
            const y = PLOT_BOTTOM - (tick / yAxisMax) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={Y_AXIS_WIDTH}
                  x2={chartWidth - 20}
                  y1={y}
                  y2={y}
                  className="weekly-emissions-chart__gridline"
                />
                <text x={Y_AXIS_WIDTH - 9} y={y + 4} textAnchor="end" className="weekly-emissions-chart__tick">
                  {tick}
                </text>
              </g>
            );
          })}
          {weeklyTotals.map(({ weekStart, totalKg }, index) => {
            const barHeight = (Math.max(0, totalKg) / yAxisMax) * plotHeight;
            const x = Y_AXIS_WIDTH + index * slotWidth + (slotWidth - barWidth) / 2;
            const y = PLOT_BOTTOM - barHeight;
            const weekLabel = formatWeekLabel(weekStart);

            return (
              <g key={weekStart}>
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx="4"
                  className="weekly-emissions-chart__bar"
                >
                  <title>{`${weekLabel}: ${totalKg.toFixed(1)} kg CO₂e`}</title>
                </rect>
                <text
                  x={x + barWidth / 2}
                  y={PLOT_BOTTOM + 24}
                  textAnchor="middle"
                  className="weekly-emissions-chart__week-label"
                >
                  {weekLabel}
                </text>
              </g>
            );
          })}
          <text
            x="14"
            y={PLOT_TOP + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${PLOT_TOP + plotHeight / 2})`}
            className="weekly-emissions-chart__axis-label"
          >
            kg CO₂e
          </text>
        </svg>
      </div>
    </div>
  );
}
