/** Use elapsed frame intervals, never the engine's smoothed physics delta. */
export function summarizeFrames(samples: readonly number[]) {
  const sorted = samples.filter(ms => Number.isFinite(ms) && ms > 0).sort((a, b) => a - b);
  const frames = sorted.length;
  const sampledMs = sorted.reduce((total, ms) => total + ms, 0);
  const quantile = (p: number) => sorted[Math.ceil(frames * p) - 1] ?? null;
  return {
    frames,
    sampledMs,
    fps: frames ? 1000 * frames / sampledMs : null,
    p95Ms: quantile(.95),
    p99Ms: quantile(.99),
    worstMs: quantile(1),
    over50ms: sorted.filter(ms => ms > 50).length,
  };
}

export class FrameMetrics {
  private samples: number[] = [];
  private start = 0;
  private cursor = 0;

  begin() {
    this.samples.length = 0;
    this.cursor = 0;
    this.start = performance.now();
  }

  add(ms: number) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    // Keep the most recent ten minutes at 60 Hz, including late spikes.
    this.samples[this.cursor] = ms;
    this.cursor = (this.cursor + 1) % 36000;
  }

  report() {
    return {elapsedMs: performance.now() - this.start, ...summarizeFrames(this.samples)};
  }
}
