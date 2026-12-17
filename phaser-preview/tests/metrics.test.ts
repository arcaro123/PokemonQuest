import {describe, it, expect} from 'vitest';
import {FrameMetrics, summarizeFrames} from '../src/core/metrics';
import {level1} from '../src/levels/level1';

describe('frame report', () => {
  it('uses the total measured duration and nearest-rank percentiles', () => {
    const samples = Array.from({length: 100}, (_, i) => 100 - i);
    expect(summarizeFrames(samples)).toEqual({
      frames: 100, sampledMs: 5050, fps: 100000 / 5050,
      p95Ms: 95, p99Ms: 99, worstMs: 100, over50ms: 50
    });
    expect(samples[0]).toBe(100);
  });

  it('excludes invalid intervals and discards measurements on reset', () => {
    const m = new FrameMetrics();
    m.begin();
    [NaN, Infinity, -1, 0, 16, 16, 16, 60].forEach(ms => m.add(ms));
    expect(m.report()).toMatchObject({frames: 4, over50ms: 1, p95Ms: 60});
    m.begin();
    expect(m.report()).toMatchObject({frames: 0, sampledMs: 0, fps: null, p95Ms: null, p99Ms: null});
  });

  it('continues recording late spikes in long sessions', () => {
    const m = new FrameMetrics();
    m.begin();
    for (let i = 0; i < 36000; i++) m.add(16);
    m.add(100);
    expect(m.report()).toMatchObject({frames: 36000, over50ms: 1, worstMs: 100});
  });
});

it('has supported collectibles', () => {
  for (const b of level1.collectibles) {
    expect(level1.platforms.some(p => b.x >= p.x && b.x < p.x + p.width && p.y - b.y === 28)).toBe(true);
  }
});
