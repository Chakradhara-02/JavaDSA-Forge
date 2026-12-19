export type Range = [number, number];
export interface Sample {
  pos: number;
  at: number;
  rate: number;
}
export interface Coverage {
  ranges: Range[];
  duration: number;
}
export function record(
  old: Coverage | undefined,
  prev: Sample | undefined,
  next: Sample,
  duration: number,
): Coverage | undefined {
  if (
    !prev ||
    !(duration > 0) ||
    !Number.isFinite(duration) ||
    prev.pos < 0 ||
    next.pos > duration + 0.25 ||
    prev.rate !== next.rate
  )
    return;
  const elapsed = (next.at - prev.at) / 1000,
    delta = next.pos - prev.pos;
  if (
    elapsed <= 0 ||
    elapsed > 1.8 ||
    delta <= 0 ||
    delta > elapsed * next.rate + 0.2
  )
    return;
  const ranges: Range[] = [];
  const segment: Range = [prev.pos, Math.min(next.pos, duration)];
  for (const [a, b] of [...(old?.ranges ?? []), segment].sort(
    (x, y) => x[0] - y[0],
  )) {
    const last = ranges.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else ranges.push([a, b]);
  }
  return { ranges, duration };
}
export function percent(c?: Coverage) {
  if (!c?.duration) return 0;
  return Math.min(
    100,
    Math.floor(
      (100 * c.ranges.reduce((sum, [a, b]) => sum + b - a, 0)) / c.duration,
    ),
  );
}
