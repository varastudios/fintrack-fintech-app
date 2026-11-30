import React, { useState } from 'react';

interface NetWorthSplineChartProps {
  points?: number[];
  height?: number;
}

export function NetWorthSplineChart({
  points = [39800, 40500, 41200, 41800, 42900, 44100, 46400, 48250.8],
  height = 84,
}: NetWorthSplineChartProps) {
  const width = 360;
  const padX = 8;
  const padY = 10;
  const min = Math.min(...points) * 0.985;
  const max = Math.max(...points) * 1.005;
  const range = max - min || 1;

  const coords = points.map((val, idx) => {
    const x = padX + (idx / Math.max(1, points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((val - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) * 0.45;
      const cp2x = p1.x - (p1.x - p0.x) * 0.45;
      d += ` C ${cp1x.toFixed(1)} ${p0.y.toFixed(1)}, ${cp2x.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(coords);
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-20 overflow-visible"
      aria-label="Net worth trend chart"
    >
      <defs>
        <linearGradient id="netWorthAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22D392" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22D392" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#netWorthAreaGrad)" />
      <path
        d={linePath}
        fill="none"
        stroke="#22D392"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r="4"
        fill="#22D392"
        stroke="#0B191B"
        strokeWidth="2"
      />
    </svg>
  );
}

interface SpendVelocityChartProps {
  labels: string[];
  values: number[];
  budgetCap: number;
}

export function SpendVelocityChart({
  labels,
  values,
  budgetCap,
}: SpendVelocityChartProps) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, values.length - 1));
  const width = 400;
  const height = 150;
  const padX = 18;
  const padTop = 26;
  const padBottom = 16;

  const safeMax = Math.max(...values, budgetCap, 100) * 1.12;
  const coords = values.map((val, idx) => {
    const x = padX + (idx / Math.max(1, values.length - 1)) * (width - padX * 2);
    const y =
      height -
      padBottom -
      (val / safeMax) * (height - padTop - padBottom);
    return { x, y, val, label: labels[idx] ?? '' };
  });

  const capY =
    height -
    padBottom -
    (budgetCap / safeMax) * (height - padTop - padBottom);

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) * 0.42;
      const cp2x = p1.x - (p1.x - p0.x) * 0.42;
      d += ` C ${cp1x.toFixed(1)} ${p0.y.toFixed(1)}, ${cp2x.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(coords);
  const last = coords[coords.length - 1] ?? { x: padX, y: height - padBottom };
  const first = coords[0] ?? { x: padX, y: height - padBottom };
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height - padBottom} L ${first.x.toFixed(1)} ${height - padBottom} Z`;
  const active = coords[activeIndex] ?? last;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible">
          <defs>
            <linearGradient id="velocityAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D392" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#22D392" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Safe Budget Cap Dashed Line */}
          <line
            x1={padX}
            y1={capY}
            x2={width - padX}
            y2={capY}
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          <path d={areaPath} fill="url(#velocityAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#22D392"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {coords.map((pt, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <g
                key={pt.label + idx}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
              >
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '5.5' : '4'}
                  fill={isSelected ? '#22D392' : '#0E1A1C'}
                  stroke="#22D392"
                  strokeWidth="2.2"
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Active Tooltip */}
        <div
          className="absolute top-0 pointer-events-none px-2.5 py-1 rounded-lg bg-[#162B2D] border border-emerald-500/30 text-xs font-mono font-semibold text-emerald-300 tabular-nums shadow-lg transition-all duration-150"
          style={{
            left: `clamp(8px, ${(active.x / width) * 100}% - 42px, calc(100% - 108px))`,
          }}
        >
          ${Math.round(active.val).toLocaleString()} {active.label.split(' ')[0]}
        </div>
      </div>

      <div className="flex items-center justify-between px-1 text-xs">
        {labels.map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className={`transition-colors cursor-pointer ${
              idx === activeIndex ? 'text-[#22D392] font-semibold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>
    </div>
  );
}

interface CircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  children?: React.ReactNode;
}

export function CircularProgressRing({
  percent,
  size = 44,
  strokeWidth = 3.5,
  color = '#22D392',
  label,
  children,
}: CircularProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children ?? (
          <span className="text-[10px] font-mono font-bold text-slate-100 tabular-nums">
            {label ?? `${Math.round(clamped)}%`}
          </span>
        )}
      </div>
    </div>
  );
}
