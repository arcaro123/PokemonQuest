export function drawPose(c, actor, clip, frame) {
  const ink = '#221f30',
    black = '#221a2b',
    cream = '#fff5ca';
  c.lineCap = c.lineJoin = 'round';
  function shape(path, fill, edge = ink, width = 2) {
    if (typeof path === 'string') path = new Path2D(path);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (edge) {
      c.lineWidth = width > 3 ? width : width * 0.66;
      c.strokeStyle = edge;
      c.stroke(path);
    }
  }
  const shade = (d, color) => shape(d, color, null);
  function oval(x, y, rx, ry, col, edge = null, rot = 0, w = 1.6) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, rot, 0, 2 * Math.PI);
    shape(p, col, edge, w);
  }
  const line = (d, col = ink, w = 1.6) => shape(d, null, col, w);
  function part(x, y, a, fn) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    fn();
    c.restore();
  }

  const fire = actor === 'flareon',
    mouse = actor === 'pikachu';
  const base = fire ? '#ed603d' : mouse ? '#ffdb42' : '#f9cc4b';
  const dark = fire ? '#993044' : mouse ? '#b2682c' : '#976135';
  const mid = fire ? '#c13a37' : '#e69835';
  const lit = fire ? '#ff9761' : '#fff083';
  const run = clip === 'run',
    jump = clip === 'jump',
    down = clip === 'duck';
  const casting = clip === 'special' || clip === 'attack';
  const cycle = (frame * Math.PI) / 4;
  const breath = clip === 'idle' ? Math.sin(cycle) : 0;
  const close = clip === 'idle' && frame === 6;
  const cast = casting
    ? (clip === 'special'
        ? [0, -0.3, -0.6, -0.5, 0.9, 1.3, 1, 0.45, 0]
        : [0, -0.2, -0.55, -0.25, 0.7, 1, 0.85, 0.4, 0])[frame]
    : 0;
  const airborne = jump ? Math.min(frame / 3, 1) : 0;
  const stride = run ? Math.cos(cycle) : 0;
  const flex = run ? Math.sin(cycle) : 0;
  const forward = (run ? 1 : 0) + airborne * 0.68;
  function eye(x, y, far = false) {
    part(x, y, far ? 0.24 : -0.36, () => {
      if (!mouse) c.scale(0.94, 0.87);
      else c.scale(0.89, 0.9);
      const w = far ? 3.2 : 4.7;
      if (close) {
        line('M-4 1 Q0 -3 4 0', black, 2);
        return;
      }
      oval(0, 0, w, 5.9, black);
      oval(0.3, 2.1, w * 0.75, 3, fire ? '#246382' : mouse ? '#954221' : '#703791');
      oval(0.4, -0.6, w * 0.79, 4.2, '#19152a');
      oval(-0.6, -2.4, far ? 1.25 : 1.75, 1.8, '#fff');
      oval(1.3, 2, 0.75, 0.9, cream);
      if (!mouse) line(far ? 'M3 -6 L1 -4' : 'M-6 -6 L-1 -5 L3 -3', ink, 2);
    });
  }
  function foot(x, y, far, angle) {
    part(x, y, angle, () => {
      c.scale(0.79, 0.86);
      shape('M-5 -5 Q-7 -1 -5 2 Q-4 4 6 3 Q10 2 7 -2 Q5 -5 1 -5', far ? dark : base, ink, 1.6);
      if (!far) shade('M-4 -1 L-3 2 L5 3 L0 3 L-4 2Z', mid);
      if (!far) line('M1 0 L2 2 M5 0 L5.5 2', dark, 1.1);
    });
  }
  // The paw and hock follow separate tracks so a leg can fold during flight.
  function leg(x, y, front, far) {
    const lead = front ? 1 : -1;
    const z = far ? -1 : 1;
    const swing = run
      ? lead * Math.cos(cycle + (far ? 0.95 : 0)) * 19 + z * 4
      : airborne * lead * (far ? 5 : 12);
    const x2 =
      x +
      swing +
      (front ? (far ? 14 : 9) : far ? -1 : -9) +
      (down ? lead * 7 : 0) +
      (casting ? 6 * cast * lead : 0);
    const lift = run
      ? Math.max(0, lead * Math.sin(cycle + (far ? 0.95 : 0)) + z * 0.13) * 9
      : airborne * (far ? 8 : 4);
    const y2 = (far ? 97 : 101) - lift;
    const joint = (x + x2) / 2 + (front ? -4 : 7);
    const bend = (y + y2) / 2 + (front ? 4 : 0);
    const skin = far ? dark : base;
    shape(
      'M' +
        (x - 8) +
        ' ' +
        y +
        ' Q' +
        (joint - 6) +
        ' ' +
        bend +
        ' ' +
        (x2 - 4) +
        ' ' +
        (y2 + 1) +
        ' L' +
        (x2 + 4) +
        ' ' +
        (y2 + 1) +
        ' Q' +
        (joint + 4) +
        ' ' +
        (bend - 2) +
        ' ' +
        (x + 8) +
        ' ' +
        (y - 2) +
        'Z',
      skin,
      ink,
      1.8,
    );
    if (!far)
      shade(
        'M' +
          (x - 7) +
          ' ' +
          y +
          ' Q' +
          (joint - 5) +
          ' ' +
          bend +
          ' ' +
          (x2 - 4) +
          ' ' +
          y2 +
          ' L' +
          x2 +
          ' ' +
          y2 +
          ' Q' +
          (joint - 3) +
          ' ' +
          (bend - 2) +
          ' ' +
          (x + 2) +
          ' ' +
          y,
        mid,
      );
    if (!far && !down)
      line(
        'M' +
          (x + 3) +
          ' ' +
          (y + 2) +
          ' Q' +
          (joint + 2) +
          ' ' +
          (bend - 3) +
          ' ' +
          (x2 + 2) +
          ' ' +
          (y2 - 6),
        lit,
        1.8,
      );
    foot(x2, y2, far, lead * lift * 0.022);
  }
  function ear(sign) {
    const far = sign === 1;
    const out = down ? 1.1 : forward * 0.47 - cast * 0.12 + breath * 0.035;
    part(far ? 10 : -12, -10, (far ? 0.32 : mouse ? -0.63 : -0.86) - out + (far ? 0.04 : -0.08), () => {
      c.scale(mouse ? 0.93 : 0.9, mouse ? 1.02 : 0.96);
      if (mouse) {
        shape('M-6 2 Q-10 -14 -1 -34 Q8 -26 6 -4 L4 3', base);
        shade('M-6 -19 Q-4 -28 -1 -34 Q4 -29 5 -19 L0 -17Z', ink);
        shade('M-6 1 Q-7 -9 -6 -17 L-2 -15 L-1 -4 L5 0Z', mid);
        line('M1 -15 Q3 -12 3 -8', lit, 2);
      } else {
        shape('M-9 4 Q-11 -7 -3 -28 L0 -35 Q11 -22 10 -4 L6 5Z', base);
        shape('M-5 -1 L-1 -27 Q8 -15 5 -2 L1 -6 L-1 -1Z', fire ? '#562335' : '#503149', ink, 1.5);
        shade('M-3 -7 L-1 -19 L3 -9 L1 -10 L0 -5Z', fire ? '#a04456' : '#91616a');
        line('M-7 -8 L-3 -24', lit, 1.5);
      }
    });
  }
  function foxHead() {
    c.scale(0.84, 0.86);
    ear(1);
    ear(-1);
    shape(
      'M-19 -5 L-25 -9 L-19 2 L-25 3 L-17 10 L-22 11 Q-8 16 1 19 Q14 20 19 13 L24 9 L21 6 L18 -6 Q14 -16 3 -17 L-3 -21 L-3 -17 Q-13 -17 -19 -5Z',
      base,
    );
    shade('M-21 -5 L-13 1 L-17 4 L-11 5 Q-8 15 13 14 Q-1 23 -19 11 L-15 10 L-22 4 L-16 3Z', mid);
    shade('M-13 -7 Q-4 -17 9 -13 L15 -7 L7 -10 L2 -8 L1 -11Z', lit);
    shade('M-2 10 Q5 8 10 10 L18 9 L14 14 Q5 20 -2 14Z', fire ? '#ffb16e' : '#ffe991');
    if (fire) {
      shape(
        'M-14 -12 Q-20 -17 -14 -27 Q-13 -21 -7 -22 Q-4 -29 -9 -36 Q4 -33 6 -25 Q13 -21 11 -14 L13 -10 Q4 -8 -2 -5 L-2 -9 Q-8 -7 -14 -12Z',
        '#ffe68d',
        ink,
        1.8,
      );
      shade(
        'M-15 -19 Q-12 -14 -8 -18 L-6 -14 L0 -16 L4 -21 L6 -16 L10 -17 L10 -11 L0 -7 L0 -10 L-9 -10Z',
        '#f3ac54',
      );
      line('M-4 -31 Q1 -28 0 -21', cream, 2.5);
    }
    shade('M-20 1 L-11 5 Q-12 11 4 16 L11 16 Q4 20 -10 14 L-16 11 L-11 10Z', mid);
    shade('M6 9 L12 8 L19 10 L14 14 L5 14 L0 12Z', fire ? '#ffd391' : '#fff3bb');
    eye(-2, 4);
    eye(16, 3, true);
    shape('M9 8 Q12 7 14 8 L12 10Z', black, black, 1);
    line('M6 12 Q10 15 12 11 Q14 14 16 11', ink, 1.2);
  }

  function fox() {
    const hips = down ? 87 : 66 - forward * 5 + breath * 1.5 - flex * 2 + cast * 2;
    const shoulder = hips - 1 + cast * 3;
    const x = 35 + forward * 2;
    if (fire)
      part(x + 1, hips + 2, forward * -0.22 + breath * 0.075 + cast * 0.13, () => {
        shape(
          'M4 5 Q-21 12 -29 -7 Q-38 -19 -24 -34 L-24 -27 Q-9 -37 -14 -49 Q4 -43 1 -24 L6 -29 Q12 -10 4 5Z',
          '#ffe08a',
        );
        shade(
          'M-30 -20 Q-25 -10 -20 -10 L-21 -17 Q-12 -8 -5 -20 L-5 -10 L1 -14 L1 4 Q-22 10 -30 -12Z',
          '#eda34d',
        );
        shade('M-25 -26 Q-18 -26 -12 -42 Q-4 -35 -10 -27 L-8 -30 Q-14 -21 -22 -21 L-20 -25 L-27 -20Z', cream);
      });
    leg(x + 8, hips, false, true);
    leg(64, shoulder, true, true);
    part(x, hips, 0, () => {
      shape('M-11 4 Q-17 -12 -4 -16 Q11 -17 23 -13 L38 -17 L33 8 Q17 14 2 9 L-8 13Z', base);
      shade('M-12 -4 Q-5 -17 11 -14 L18 -10 Q3 -12 -12 -4Z', lit);
      shade('M-10 2 Q6 9 22 2 L32 -2 L29 9 Q17 13 4 9 L-6 11Z', mid);
      if (!fire) {
        shape(
          'M14 -10 L-3 -21 L-4 -16 L-25 -30 L-17 -11 L-32 -16 L-19 -2 L-30 2 L-16 6 L-22 12 L-6 9 L4 5',
          base,
        );
        shade('M-27 -11 L-12 -6 L-15 -12 L-2 -6 L-3 -12 L8 -3 L-7 6 L-18 10 L-13 4 L-22 1 L-14 -2Z', mid);
        line('M-20 -22 L-11 -15 L-12 -19 L-4 -14', lit, 2);
      }
    });
    leg(x - 2, hips, false, false);
    leg(59, shoulder, true, false);
    oval(x - 2, hips, 8.5, 8, base);
    oval(57, shoulder, 8, 7, base);
    const hx = 79 + forward * 3 + cast * 3;
    const hy = down ? 81 : 55 + forward * 2 + breath * 2 + cast * 4 - flex * 2;
    part(hx - 14, hy + (down ? 10 : 9), -0.15 + forward * 0.34, () => {
      c.scale(0.87, 0.86);
      if (down) c.scale(1, 0.54);
      else if (run || jump) c.scale(1, 0.78);
      if (fire) {
        shape(
          'M-14 -16 Q-28 -18 -20 -5 Q-30 -6 -24 6 L-26 5 Q-21 17 -11 14 Q-8 23 3 24 L1 21 Q17 24 20 13 Q31 7 23 -4 L16 -12Z',
          '#ffe38a',
        );
        shade(
          'M-23 1 Q-17 11 -13 2 Q-12 11 -4 9 Q3 17 10 11 Q18 13 24 4 Q20 13 16 12 Q15 21 3 20 Q-7 22 -10 13 Q-22 14 -23 1Z',
          '#f0a04f',
        );
        shade('M-19 -2 Q-16 -14 -10 -9 L-6 1 Q-14 -3 -17 4Z', cream);
      } else {
        shape(
          'M-6 -14 L-25 -22 L-20 -10 L-32 -10 L-21 -1 L-29 4 L-15 5 L-18 16 L-8 11 L2 26 L6 15 L16 22 L16 11 L26 13 L21 3 L29 -2 L19 -7 L12 -14Z',
          '#fffbe1',
        );
        shade(
          'M-23 -7 L-10 -4 L-12 -12 L2 -1 L1 2 L18 -2 L13 3 L22 9 L13 7 L14 17 L5 11 L2 21 L-4 9 L-15 12 L-11 3 L-21 3 L-14 -1Z',
          '#bbc2da',
        );
        shade('M-9 1 L1 7 L11 4 L2 14Z', '#e7e6f4');
      }
    });
    part(hx, hy, forward * 0.08 + cast * 0.08, foxHead);
  }
  function electric() {
    const lean = forward + cast * 0.42;
    const hx = down ? 72 : 66 + lean * 13,
      hy = down ? 82 : 56 + breath * 1.6 + lean * 9 - 3 * flex;
    const hip = down ? 88 : 82 - forward * 5 - 3 * flex;
    part(40 + forward * 3, hip - 3, breath * 0.06 - 0.14 * forward + 0.05 * flex + 0.05, () => {
      c.scale(0.98, 1.14);
      shape(
        'M7 3 L-5 9 L-14 -3 L-24 0 L-23 -17 L-33 -14 L-34 -42 L-5 -29 L-8 -15 L-14 -14 L-13 -9 L-6 -11 L-1 0 L4 -3Z',
        base,
      );
      shade('M-32 -39 L-8 -28 L-10 -25 L-27 -31 L-31 -20Z', lit);
      shade('M-8 -27 L-8 -16 L-16 -15 L-20 -7 L-20 -19 L-13 -19Z', mid);
      shade('M-13 -3 L-6 -10 L0 0 L6 -2 L6 3 L-5 8Z', '#ae5538');
    });
    const sx = run ? stride * 15 : airborne * 8;
    const backPawY = down ? 98 : 98 - (run ? Math.max(0, flex) * 13 : airborne * 8);
    const nearPawY = down ? 99 : 98.5 - (run ? Math.max(0, -flex) * 14 : airborne * 5);
    function shin(x, y, toX, toY, col) {
      const path = 'M' + x + ' ' + y + ' Q' + (x + (toX - x) * 0.15) + ' ' + (y + 7) + ' ' + toX + ' ' + toY;
      line(path, ink, 13);
      line(path, col, 9);
    }
    shin(65, hip + 5, 69 + 0.85 * sx, backPawY - 2, dark);
    part(69 + 0.85 * sx, backPawY, -0.2 + stride * 0.3, () => {
      oval(0, 0, 10, 5, dark, ink, 0, 2);
    });
    part(55, hip, 0.14 * lean, () => {
      c.scale(0.88, 1);
      shape('M-14 -26 Q-24 -6 -21 8 Q-20 18 -5 17 L14 16 Q30 9 23 -4 L17 -29Z', base);
      shade('M-20 -4 Q-16 13 3 12 L17 10 L22 8 Q18 18 -8 16 Q-23 16 -20 -4Z', mid);
      shade('M-13 -19 Q-4 -9 19 -10 L22 -3 L2 -3 L-13 -10Z', mid);
      line('M-16 -8 L-10 -4 M-18 -1 L-14 1', '#a85636', 3);
      if (!down) {
        shade('M-18 7 Q-16 4 -14 5 Q-8 12 5 12 L12 11 Q-6 18 -13 14Z', dark);
        shade('M-7 11 Q-2 2 11 0 Q21 0 20 5 L15 9 L9 11 Q2 13 -7 11Z', '#ffe983');
      }
    });
    if (run || jump) {
      shin(45, hip + 10, 44 - sx, nearPawY - 2, base);
      oval(46, hip + 9, 7, 5, base);
    }
    part(44 - sx, nearPawY, 0.05 + stride * 0.4, () => {
      oval(0, 0, 9, 5, base, ink, 0, 2);
      line('M3 0 L4 4 M6 0 L7 3', dark, 1);
    });
    if (!down) {
      for (const sign of [-1, 1]) {
        const a = sign * stride * 0.9 - lean * 0.55 + cast * 0.48;
        part(62 + sign * 11 + forward * 3, 70 + forward * 2, a + 0.16, () => {
          c.scale(0.83, 1.1);
          shape('M-6 0 Q-8 11 -3 15 L0 13 L3 15 Q8 11 5 -1', base, ink, 1.8);
          shade('M-5 4 Q-4 12 4 11 L3 13 L0 11 L-3 13Z', mid);
        });
      }
    }
    part(hx, hy, 0.05 * lean, () => {
      c.scale(0.87, 0.87);
      ear(1);
      ear(-1);
      shape(
        'M-21 -10 Q-13 -21 5 -19 Q20 -19 23 -5 L26 4 Q28 15 15 18 Q2 22 -13 18 Q-28 15 -26 5 L-23 -1Z',
        base,
      );
      shade('M-22 -8 Q-21 7 -13 12 Q0 20 20 14 Q13 22 -10 18 Q-26 16 -25 6Z', mid);
      shade('M-17 -12 Q-8 -20 9 -17 L13 -14 L2 -15 L-5 -12 L-5 -14Z', lit);
      oval(-16, 8, 6.1, 5.4, '#e7352e', '#b73925', 0, 1.2);
      oval(-16, 6, 3, 1.4, '#ff8360');
      oval(22, 8, 3.2, 5.4, '#e7352e', '#ba3827', 0.18, 1);
      eye(-5, 0);
      eye(16, 0, true);
      shape('M5 5 L10 5 L8 7Z', black, ink, 1.3);
      if (cast > 0.3 || run) {
        shape('M4 11 L14 11 Q10 23 4 11Z', '#a33c50', ink, 1.3);
        oval(9, 14, 2.1, 1.2, '#ff8896');
      }
      line('M1 10 Q4 13 8 9 Q11 13 15 10', ink, 1.4);
    });
  }
  if (mouse) electric();
  else fox();
  if (clip === 'special' && frame >= 1 && frame <= 7) {
    const glow = fire ? '#ff8b3e' : mouse ? '#ffec41' : '#73edff';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.24 * frame;
      const radius = 30 + frame * 2;
      part(56 + Math.cos(a) * radius, 58 + Math.sin(a) * radius, 0.2, () => {
        const d = 2 + 3 * Math.sin(frame * 0.4);
        const spark = new Path2D();
        for (let j = 0; j < 8; j++) {
          const r = j % 2 ? d * 0.34 : d;
          spark.lineTo(r * Math.cos((j * Math.PI) / 4), r * Math.sin((j * Math.PI) / 4));
        }
        spark.closePath();
        shape(spark, cream, glow, 1.6);
      });
    }
  }
}
