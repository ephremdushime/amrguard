import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

/**
 * Tier 1 & Tier 2 Institutional Motion Primitives
 *
 * - SSR-safe (works cleanly with react-dom/server tests)
 * - Strictly honors `prefers-reduced-motion: reduce`
 * - Uses GPU-composited animations (`transform`, `opacity`) and `tabular-nums`
 */

export const INSTITUTIONAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useAnimatedNumber(target: number, durationMs = 340): number {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    if (!Number.isFinite(target)) {
      currentRef.current = 0;
      setDisplay(0);
      return;
    }
    if (reduced || durationMs <= 0 || typeof requestAnimationFrame !== 'function') {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startValue = currentRef.current;
    if (startValue === target) return;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const next = startValue + (target - startValue) * easeOutCubic(progress);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, reduced]);

  return display;
}

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  durationMs = 340,
  className = '',
}: AnimatedNumberProps) {
  const animated = useAnimatedNumber(value, durationMs);
  const formatted =
    decimals > 0
      ? animated.toFixed(decimals)
      : Math.round(animated).toLocaleString();

  return (
    <span className={`tabularNums ${className}`.trim()}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function AnimatedMetricCard({
  index = 0,
  className = 'metric',
  children,
}: {
  index?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const delay = Math.min(index, 6) * 0.045;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: INSTITUTIONAL_EASE }}
      whileHover={{ y: -2, transition: { duration: 0.14 } }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedPageStage({
  stageKey,
  children,
}: {
  stageKey: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      key={stageKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      transition={{ duration: 0.2, ease: INSTITUTIONAL_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedListItem({
  itemKey,
  className,
  style,
  onClick,
  children,
}: {
  itemKey: string | number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      key={itemKey}
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: -4 }}
      transition={{ duration: 0.2, ease: INSTITUTIONAL_EASE }}
      className={className}
      style={style}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
}

export function LivePulseDot({ active = true, label }: { active?: boolean; label?: string }) {
  return (
    <span className="livePulseWrap" aria-label={label}>
      <span className={active ? 'live livePulse' : 'demoDot'} />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius = 6,
  style,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className="skeletonShimmer"
      aria-hidden="true"
      style={{ width, height, borderRadius: radius, ...style }}
    />
  );
}

export function SkeletonMetricGrid({ count = 4 }: { count?: number }) {
  const gridClass = count === 4 ? 'metricGrid four' : count === 3 ? 'metricGrid three' : 'metricGrid';
  return (
    <div className={gridClass} aria-busy="true" aria-label="Loading operational metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="metric" key={idx} style={{ display: 'grid', gap: 10 }}>
          <SkeletonBlock width={28} height={28} radius={7} />
          <SkeletonBlock width="65%" height={11} radius={4} />
          <SkeletonBlock width="45%" height={24} radius={5} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 4, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div style={{ display: 'grid', gap: 10, padding: '8px 0' }} aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gap: 12,
            padding: '8px 0',
            borderBottom: '1px solid #edf2ef',
          }}
        >
          {Array.from({ length: columns }).map((__, cIdx) => (
            <SkeletonBlock
              key={cIdx}
              width={cIdx === 0 ? '80%' : cIdx === columns - 1 ? '55%' : '70%'}
              height={13}
              radius={4}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
