import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DistrictSurveillanceRow,
  FacilityMeasure,
  ObservabilityMetrics,
  OperationsSummary,
  WhoAwareBreakdown,
} from '../types';
import { AnimatedNumber, useReducedMotion } from './MotionPrimitives';

function useIsClient(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

function InstitutionalTooltip({
  active,
  label,
  payload,
  unit = '',
}: {
  active?: boolean;
  label?: string;
  payload?: ReadonlyArray<TooltipPayloadEntry>;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const suppressedFlag = Boolean(payload[0]?.payload?.cell_suppression_applied);
  return (
    <div className="chartTooltip">
      <strong>{label}</strong>
      {payload.map((entry, idx) => (
        <div className="chartTooltipRow" key={idx}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <i
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                background: entry.color || '#146b59',
                display: 'inline-block',
              }}
            />
            {entry.name}
          </span>
          <b>
            {entry.value}
            {unit}
          </b>
        </div>
      ))}
      {suppressedFlag && (
        <div style={{ marginTop: 4, fontSize: 10, color: '#9a5b13' }}>
          * Counts between 1–4 masked (&lt;5 privacy guard)
        </div>
      )}
    </div>
  );
}

/**
 * Animated SVG Radial Gauge tracking the WHO >= 60% Access antibiotic target.
 */
export function AwareRadialGauge({
  accessPercentage,
  meetsTarget,
  subtitle = 'WHO ≥60% Target',
}: {
  accessPercentage: number;
  meetsTarget: boolean;
  subtitle?: string;
}) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, accessPercentage));
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor = meetsTarget ? '#16a34a' : '#d97706';

  return (
    <div className="radialGaugeCard" aria-label={`WHO Access share ${clamped.toFixed(1)} percent`}>
      <svg viewBox="0 0 72 72" className="awareRingSvg" role="img" aria-hidden="true">
        <circle cx="36" cy="36" r={radius} fill="none" stroke="#e4ece7" strokeWidth="6.5" />
        <circle
          className="awareRingArc"
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference.toFixed(2)}
          strokeDashoffset={dashOffset.toFixed(2)}
        />
      </svg>
      <div style={{ minWidth: 0 }}>
        <span className="eyebrow">ACCESS SHARE</span>
        <div style={{ fontSize: 22, fontWeight: 800, color: strokeColor, lineHeight: 1.15, marginTop: 2 }}>
          <AnimatedNumber value={clamped} decimals={1} suffix="%" />
        </div>
        <small style={{ color: 'var(--muted)', fontSize: 10 }}>{subtitle}</small>
      </div>
    </div>
  );
}

/**
 * Animated WHO AWaRe Access / Watch / Reserve stacked proportion bar.
 */
export function AwareStackedBar({
  breakdown,
}: {
  breakdown: Pick<
    WhoAwareBreakdown,
    'access_percentage' | 'watch_percentage' | 'reserve_percentage' | 'access_count' | 'watch_count' | 'reserve_count'
  >;
}) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div className="awareBar" role="img" aria-label="WHO AWaRe Access, Watch, and Reserve distribution">
        <div style={{ width: `${breakdown.access_percentage}%`, background: '#16a34a' }}>
          {breakdown.access_percentage > 10 ? `Access ${breakdown.access_percentage}%` : ''}
        </div>
        <div style={{ width: `${breakdown.watch_percentage}%`, background: '#f59e0b' }}>
          {breakdown.watch_percentage > 10 ? `Watch ${breakdown.watch_percentage}%` : ''}
        </div>
        <div style={{ width: `${breakdown.reserve_percentage}%`, background: '#dc2626' }}>
          {breakdown.reserve_percentage > 7 ? `Reserve ${breakdown.reserve_percentage}%` : ''}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 11,
          color: 'var(--muted)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <i style={{ width: 9, height: 9, borderRadius: 2, background: '#16a34a', display: 'inline-block' }} />
          Access: <b style={{ color: 'var(--ink)' }}><AnimatedNumber value={breakdown.access_percentage} decimals={1} suffix="%" /></b> ({breakdown.access_count})
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <i style={{ width: 9, height: 9, borderRadius: 2, background: '#f59e0b', display: 'inline-block' }} />
          Watch: <b style={{ color: 'var(--ink)' }}><AnimatedNumber value={breakdown.watch_percentage} decimals={1} suffix="%" /></b> ({breakdown.watch_count})
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <i style={{ width: 9, height: 9, borderRadius: 2, background: '#dc2626', display: 'inline-block' }} />
          Reserve: <b style={{ color: 'var(--ink)' }}><AnimatedNumber value={breakdown.reserve_percentage} decimals={1} suffix="%" /></b> ({breakdown.reserve_count})
        </span>
      </div>
    </div>
  );
}

/**
 * Animated Recharts grouped BarChart comparing Facility Reconciliation % vs Stewardship Review %.
 */
export function FacilityComparisonChart({ facilities }: { facilities: FacilityMeasure[] }) {
  const isClient = useIsClient();
  const reduced = useReducedMotion();

  if (facilities.length === 0) return null;

  const data = facilities.map((f) => ({
    name: f.facility_name.length > 18 ? `${f.facility_name.slice(0, 17)}…` : f.facility_name,
    Reconciliation: f.reconciliation_rate,
    'Reviews Done': f.review_completion_rate,
  }));

  if (!isClient) {
    return (
      <div className="chartContainer" aria-label={`Facility comparison chart (${facilities.length} facilities)`} />
    );
  }

  return (
    <div className="chartContainer" aria-label="Facility reconciliation and review comparison chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 4 }} barGap={6}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6eee9" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={{ stroke: '#d8e3dc' }} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={false} tickLine={false} unit="%" />
          <ReferenceLine y={80} stroke="#146b59" strokeDasharray="4 4" strokeOpacity={0.55} />
          <Tooltip content={<InstitutionalTooltip unit="%" />} cursor={{ fill: 'rgba(20, 107, 89, 0.05)' }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="Reconciliation"
            fill="#146b59"
            radius={[5, 5, 0, 0]}
            maxBarSize={36}
            isAnimationActive={!reduced}
            animationDuration={420}
          />
          <Bar
            dataKey="Reviews Done"
            fill="#4d9b7e"
            radius={[5, 5, 0, 0]}
            maxBarSize={36}
            isAnimationActive={!reduced}
            animationDuration={480}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Animated Recharts stacked BarChart for District WHO GLASS Surveillance (with AWaRe / DOT mode toggle).
 */
export function DistrictSurveillanceChart({ rows }: { rows: DistrictSurveillanceRow[] }) {
  const isClient = useIsClient();
  const reduced = useReducedMotion();
  const [metricView, setMetricView] = useState<'aware' | 'dot'>('aware');

  if (rows.length === 0) return null;

  const data = rows.map((r) => ({
    district: r.district,
    Access: r.aware_counts.ACCESS ?? 0,
    Watch: r.aware_counts.WATCH ?? 0,
    Reserve: r.aware_counts.RESERVE ?? 0,
    'Estimated DOT': r.total_dot,
    'Total Units': r.total_units,
    cell_suppression_applied: r.cell_suppression_applied,
  }));

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <span className="eyebrow">DISTRICT SURVEILLANCE VISUALIZATION</span>
        <div className="filterChips">
          <button
            type="button"
            className={metricView === 'aware' ? 'primary' : ''}
            onClick={() => setMetricView('aware')}
          >
            AWaRe Orders
          </button>
          <button
            type="button"
            className={metricView === 'dot' ? 'primary' : ''}
            onClick={() => setMetricView('dot')}
          >
            Days of Therapy (DOT)
          </button>
        </div>
      </div>

      {!isClient ? (
        <div className="chartContainer" aria-label={`District surveillance chart (${rows.length} districts)`} />
      ) : (
        <div className="chartContainer" aria-label="District surveillance animated bar chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e6eee9" vertical={false} />
              <XAxis dataKey="district" tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={{ stroke: '#d8e3dc' }} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={false} tickLine={false} />
              <Tooltip content={<InstitutionalTooltip />} cursor={{ fill: 'rgba(20, 107, 89, 0.05)' }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {metricView === 'aware' ? (
                <>
                  <Bar dataKey="Access" stackId="a" fill="#16a34a" maxBarSize={42} isAnimationActive={!reduced} animationDuration={380} />
                  <Bar dataKey="Watch" stackId="a" fill="#f59e0b" maxBarSize={42} isAnimationActive={!reduced} animationDuration={420} />
                  <Bar dataKey="Reserve" stackId="a" fill="#dc2626" radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={!reduced} animationDuration={460} />
                </>
              ) : (
                <Bar
                  dataKey="Estimated DOT"
                  fill="#146b59"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={46}
                  isAnimationActive={!reduced}
                  animationDuration={400}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/**
 * Animated Recharts BarChart showing Facility Prescription -> Dispense flow.
 */
export function PrescriptionFlowChart({ summary }: { summary: OperationsSummary }) {
  const isClient = useIsClient();
  const reduced = useReducedMotion();

  const data = [
    { stage: 'Orders', count: summary.prescriptions, color: '#123a35' },
    { stage: 'Validated', count: summary.validated, color: '#146b59' },
    { stage: 'Dispensed Rx', count: summary.prescriptions_with_dispense ?? 0, color: '#2b9374' },
    { stage: 'Transactions', count: summary.dispensing_transactions, color: '#63b597' },
    { stage: 'Blocked', count: summary.blocked, color: '#c45b57' },
  ];

  if (!isClient) {
    return <div className="chartContainer" aria-label="Prescription and dispensing flow chart" />;
  }

  return (
    <div className="chartContainer" aria-label="Prescription and dispensing flow animated chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 14, left: -14, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6eee9" vertical={false} />
          <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={{ stroke: '#d8e3dc' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={false} tickLine={false} />
          <Tooltip content={<InstitutionalTooltip />} cursor={{ fill: 'rgba(20, 107, 89, 0.05)' }} />
          <Bar dataKey="count" name="Count" radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={!reduced} animationDuration={420}>
            {data.map((entry) => (
              <Cell key={entry.stage} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Animated Recharts horizontal BarChart visualizing Platform Telemetry counters.
 */
export function PlatformTelemetryChart({ metrics }: { metrics: ObservabilityMetrics }) {
  const isClient = useIsClient();
  const reduced = useReducedMotion();

  const data = [
    { name: 'Orders', value: metrics.prescriptions_total, color: '#146b59' },
    { name: 'Dispenses', value: metrics.dispenses_total, color: '#2b9374' },
    { name: 'Active Batches', value: metrics.active_batches, color: '#4d9b7e' },
    { name: 'Outbox Pending', value: metrics.outbox_pending, color: '#d97706' },
    { name: 'Outbox DLQ', value: metrics.outbox_dead_letter, color: '#dc2626' },
    { name: 'Auth Failures', value: metrics.auth_failures_total, color: '#b94f4d' },
  ];

  if (!isClient) {
    return <div className="chartContainer" aria-label="Platform telemetry bar chart" />;
  }

  return (
    <div className="chartContainer" aria-label="Platform observability animated chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6eee9" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#5b7068' }} axisLine={{ stroke: '#d8e3dc' }} tickLine={false} />
          <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 10, fill: '#435d56' }} axisLine={false} tickLine={false} />
          <Tooltip content={<InstitutionalTooltip />} cursor={{ fill: 'rgba(20, 107, 89, 0.05)' }} />
          <Bar dataKey="value" name="Events / Count" radius={[0, 5, 5, 0]} barSize={18} isAnimationActive={!reduced} animationDuration={420}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
