import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type { PLTrends30d } from '../types';

interface BranchPLChartProps {
  trends: PLTrends30d;
  title?: string;
  subtitle?: string;
}

type ChartMode = 'branches' | 'daily_net' | 'cumulative';

const BRANCH_COLORS = [
  '#f59e0b', // Amber gold
  '#0ea5e9', // Sky blue
  '#10b981', // Emerald
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#f97316', // Orange
  '#14b8a6', // Teal
  '#6366f1', // Indigo
];

function formatINRCompact(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

function formatINRFull(val: number): string {
  const sign = val < 0 ? '-' : val > 0 ? '+' : '';
  return `${sign}₹${Math.abs(val).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const BranchPLChart: React.FC<BranchPLChartProps> = ({
  trends,
  title = '30-Day Daily Profit / Loss Trends',
  subtitle = 'House daily P/L across all branches over the last 30 days',
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('branches');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL');

  const branchColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    trends.branches.forEach((b, idx) => {
      map[b.id] = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    });
    return map;
  }, [trends.branches]);

  const activeBranch = useMemo(
    () => trends.branches.find((b) => b.id === selectedBranchId) || null,
    [trends.branches, selectedBranchId]
  );

  // Build dynamic series adding `selectedValue` and `selectedCumulative` for the chosen branch filter
  const chartData = useMemo(() => {
    let running = 0;
    return trends.series.map((row): Record<string, string | number> => {
      const value =
        selectedBranchId === 'ALL'
          ? Number(row.totalPL || 0)
          : Number(row[selectedBranchId] || 0);
      running = Number((running + value).toFixed(2));
      return {
        ...row,
        date: String(row.date || ''),
        label: String(row.label || ''),
        selectedValue: value,
        selectedCumulative:
          selectedBranchId === 'ALL' ? Number(row.cumulativePL || running) : running,
      };
    });
  }, [trends.series, selectedBranchId]);

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return {
        netPL: 0,
        profitableDays: 0,
        totalDays: 0,
        bestDay: { label: '-', value: 0 },
        topBranch: trends.branches[0] || null,
      };
    }

    let netPL = 0;
    let profitableDays = 0;
    let bestDay = { label: String(chartData[0].label || ''), value: Number(chartData[0].selectedValue || 0) };

    for (const row of chartData) {
      const v = Number(row.selectedValue || 0);
      netPL += v;
      if (v > 0) profitableDays += 1;
      if (v > bestDay.value) {
        bestDay = { label: String(row.label || ''), value: v };
      }
    }

    const sortedBranches = [...trends.branches].sort((a, b) => b.totalPL30d - a.totalPL30d);

    return {
      netPL: Number(netPL.toFixed(2)),
      profitableDays,
      totalDays: chartData.length,
      bestDay,
      topBranch: sortedBranches[0] || null,
    };
  }, [chartData, trends.branches]);

  const visibleBranches = useMemo(() => {
    if (selectedBranchId === 'ALL') return trends.branches;
    return trends.branches.filter((b) => b.id === selectedBranchId);
  }, [trends.branches, selectedBranchId]);

  const customTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: Record<string, string | number> }> }) => {
    if (!active || !payload || payload.length === 0) return null;
    const row = payload[0].payload;
    const dateStr = String(row.date || row.label || '');
    const selectedVal = Number(row.selectedValue || 0);
    const cumVal = Number(row.selectedCumulative || 0);

    return (
      <div className="bg-[#0b0b0b] text-white border border-amber-400/35 rounded-lg shadow-xl px-3.5 py-2.5 text-xs min-w-[210px] space-y-1.5">
        <div className="flex items-center justify-between gap-4 pb-1 border-b border-white/10">
          <span className="font-bold text-[#f5cc2e]">{String(row.label || dateStr)}</span>
          <span className="font-mono text-[10px] text-neutral-400">{dateStr}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-300">
            {activeBranch ? `${activeBranch.branchName} Daily P/L` : 'All Branches Net P/L'}
          </span>
          <span
            className={`font-mono font-bold ${
              selectedVal >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatINRFull(selectedVal)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-400">30D Cumulative</span>
          <span
            className={`font-mono font-semibold ${
              cumVal >= 0 ? 'text-amber-300' : 'text-rose-300'
            }`}
          >
            {formatINRFull(cumVal)}
          </span>
        </div>

        {selectedBranchId === 'ALL' && trends.branches.length > 0 && (
          <div className="pt-1.5 border-t border-white/10 space-y-1">
            {trends.branches.map((br) => {
              const brVal = Number(row[br.id] || 0);
              return (
                <div key={br.id} className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="flex items-center gap-1.5 text-neutral-300 truncate max-w-[130px]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: branchColorMap[br.id] }}
                    />
                    <span className="truncate">{br.branchName}</span>
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      brVal >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatINRFull(brVal)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
      {/* Header bar */}
      <div className="bg-[#0b0b0b] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
            {stats.netPL >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-400" />
            )}
            <span>{title}</span>
          </h2>
          <p className="text-[11px] text-neutral-300">{subtitle}</p>
        </div>

        {/* Chart mode toggle */}
        <div className="inline-flex items-center rounded-md bg-white/10 p-0.5 border border-white/15">
          {[
            { id: 'branches' as ChartMode, label: 'All Branches' },
            { id: 'daily_net' as ChartMode, label: 'Daily Net P/L' },
            { id: 'cumulative' as ChartMode, label: 'Cumulative P/L' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setChartMode(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                chartMode === tab.id
                  ? 'bg-[#f5cc2e] text-slate-900 shadow-sm'
                  : 'text-neutral-200 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* 4 Compact KPI Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {activeBranch ? `${activeBranch.branchName} (30D)` : '30-Day Net P/L'}
            </div>
            <div
              className={`text-base font-mono font-extrabold tabular-nums mt-0.5 ${
                stats.netPL >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatINRFull(stats.netPL)}
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Profitable Days
            </div>
            <div className="text-base font-mono font-extrabold text-slate-900 tabular-nums mt-0.5">
              {stats.profitableDays} / {stats.totalDays} Days
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Best Day ({stats.bestDay.label})
            </div>
            <div
              className={`text-base font-mono font-extrabold tabular-nums mt-0.5 ${
                stats.bestDay.value >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatINRFull(stats.bestDay.value)}
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Top Branch (30D)
            </div>
            <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
              {stats.topBranch ? (
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate">{stats.topBranch.branchName}</span>
                  <span
                    className={`font-mono text-xs shrink-0 ${
                      stats.topBranch.totalPL30d >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatINRCompact(stats.topBranch.totalPL30d)}
                  </span>
                </span>
              ) : (
                'No branches'
              )}
            </div>
          </div>
        </div>

        {/* Branch Filter Pills */}
        {trends.branches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedBranchId('ALL')}
              className={`px-3 py-1 rounded-md border text-xs font-bold transition-colors ${
                selectedBranchId === 'ALL'
                  ? 'bg-slate-900 text-[#f5cc2e] border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              All Branches ({trends.branches.length})
            </button>
            {trends.branches.map((br) => {
              const isSelected = selectedBranchId === br.id;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => setSelectedBranchId(isSelected ? 'ALL' : br.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-bold transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: branchColorMap[br.id] }}
                  />
                  <span>{br.branchName}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      br.totalPL30d >= 0
                        ? isSelected
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                        : isSelected
                        ? 'text-rose-400'
                        : 'text-rose-700'
                    }`}
                  >
                    {formatINRCompact(br.totalPL30d)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Chart Area */}
        {chartData.length === 0 ? (
          <div className="h-[320px] w-full flex items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
            No branch P/L history available for the last 30 days.
          </div>
        ) : (
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'cumulative' ? (
                <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="winzillaCumGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={18}
                  />
                  <YAxis
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                  />
                  <Tooltip content={customTooltip as any} />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="selectedCumulative"
                    name="Cumulative P/L"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    fill="url(#winzillaCumGrad)"
                    activeDot={{ r: 5, fill: '#0b0b0b', stroke: '#f5cc2e', strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : chartMode === 'daily_net' ? (
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={18}
                  />
                  <YAxis
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                  />
                  <Tooltip content={customTooltip as any} />
                  <ReferenceLine y={0} stroke="#64748b" strokeWidth={1.2} />
                  <Bar dataKey="selectedValue" name="Daily Net P/L" radius={[3, 3, 0, 0]} maxBarSize={22}>
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.date || index}`}
                        fill={Number(entry.selectedValue || 0) >= 0 ? '#10b981' : '#ef4444'}
                      />
                    ))}
                  </Bar>
                </ComposedChart>
              ) : (
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    minTickGap={18}
                  />
                  <YAxis
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                  />
                  <Tooltip content={customTooltip as any} />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
                  {visibleBranches.map((br) => (
                    <Line
                      key={br.id}
                      type="monotone"
                      dataKey={br.id}
                      name={br.branchName}
                      stroke={branchColorMap[br.id]}
                      strokeWidth={2.2}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  ))}
                  {selectedBranchId === 'ALL' && trends.branches.length > 1 && (
                    <Line
                      type="monotone"
                      dataKey="totalPL"
                      name="All Branches Combined"
                      stroke="#0f172a"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                  )}
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};
