import { expect, it } from 'vitest';
import { positionHealthBars } from '../src/enemies/health';

it('separates three crossing bars, stays inside the viewport and returns to normal after a kill', () => {
  const targets = [0, 0, 0].map(() => ({
    sprite: { active: true, x: 1014, y: 230, displayHeight: 46, originY: 0.5 },
    health: {
      visible: true,
      width: 40,
      height: 12,
      x: 0,
      y: 0,
      setPosition(x: number, y: number) {
        this.x = x;
        this.y = y;
      },
      setVisible(value: boolean) {
        this.visible = value;
      },
    },
  }));
  const update = () => positionHealthBars(targets as unknown as Parameters<typeof positionHealthBars>[0]);
  update();
  expect(targets.map((e) => e.health.x)).toEqual([1002, 1002, 1002]);
  expect(targets.map((e) => e.health.y)).toEqual([197, 183, 169]);
  targets[0].sprite.active = false;
  targets[1].sprite.x = 150;
  update();
  expect(targets[0].health.visible).toBe(false);
  expect(targets[1].health.x).toBe(150);
  expect(targets[1].health.y).toBe(197);
  expect(targets[2].health.y).toBe(197);
});
