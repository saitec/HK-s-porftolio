import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Ten days, one piece of work, two people: one does a tenth of it every day, the other does
 * nothing, then everything. Both finish. From "Intensity or consistency?" (2019).
 */
const W = 600;
const H = 300;
const X = (day) => 34 + (day / 10) * (W - 60);
const Y = (done) => H - 34 - done * (H - 70);
const STEADY = Array.from({ length: 11 }, (_, i) => i / 10);
const MS = 420;
/** The bead's picture, with its shadow: the bead is 20 of it */
const BEAD = 46;
const SCREW = 25;

function burst(rand = Math.random) {
  // Quiet days and wild ones, scaled so day ten is always done
  const raw = Array.from({ length: 10 }, () => (rand() < 0.42 ? rand() * 0.12 : rand() ** 2 * 3 + 0.4));
  raw[9] = Math.max(raw[9], 1.6);
  const sum = raw.reduce((a, b) => a + b, 0);
  let total = 0;
  const out = [0];
  for (const r of raw) out.push((total += r / sum));
  out[10] = 1;
  return out;
}

// The first run is the same on the server and in the browser
let seed = 7;
const first = burst(() => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);

const pathTo = (values, t) => {
  const whole = Math.floor(t);
  const points = values.slice(0, whole + 1).map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`);
  if (whole < 10) points.push(`${X(t).toFixed(1)} ${Y(values[whole] + (values[whole + 1] - values[whole]) * (t - whole)).toFixed(1)}`);
  return `M${points.join('L')}`;
};
const valueAt = (values, t) => {
  const whole = Math.min(9, Math.floor(t));
  return values[whole] + (values[whole + 1] - values[whole]) * (t - whole);
};

function remark(values, t) {
  if (t >= 10) return 'Same deadline. Same quality. Very different Tuesdays.';
  const day = Math.floor(t);
  const did = values[day + 1] - values[day];
  const pct = Math.round(did * 100);
  if (pct <= 2) return `Day ${day + 1}. Intense did nothing. Nobody panic.`;
  if (pct >= 24) return `Day ${day + 1}. Intense just did ${pct}% in one go.`;
  return `Day ${day + 1}. Consistent did 10%. Again.`;
}

/** Two gears that mesh. The big one goes round twice in ten days */
function Gears({ done, name, children }) {
  const turn = done * 720;
  return (
    <span>
      <span className="ten__gears" data-gears={name} style={{ '--turn': turn.toFixed(0) }}>
        <img src={`/toys/gear-${name === 'intense' ? 'orange' : 'white'}.webp`} alt="" style={{ rotate: `${turn.toFixed(1)}deg` }} />
        <img src="/toys/gear-steel.webp" alt="" style={{ rotate: `${(turn * -1.538 + 13.8).toFixed(1)}deg` }} />
      </span>
      {children}
    </span>
  );
}

/** Steel rods, screwed together at the end of every day */
function Rod({ values, t, under, ...rest }) {
  const path = pathTo(values, t);
  return (
    <>
      <path d={path} className="ten__line" {...rest} />
      <path d={path} className="ten__body" data-soft="" {...rest} />
      <path d={path} className="ten__body" {...rest} />
      <path d={path} className="ten__shine" />
      {/* Where two rods meet, one screw holds both */}
      {values.slice(0, Math.floor(t) + 1).map((value, i) => under && Math.abs(under[i] - value) < 0.06 ? null : (
        <image key={i} href="/toys/screw.webp" x={X(i) - SCREW / 2} y={Y(value) - SCREW / 2} width={SCREW} height={SCREW} />
      ))}
    </>
  );
}

export default function TenDays() {
  const [values, setValues] = useState(first);
  const [t, setT] = useState(10);
  const frame = useRef(0);
  const run = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setValues(burst());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setT(10);
    const start = performance.now();
    const step = (now) => {
      const next = Math.min(10, Math.max(0, now - start) / MS);
      setT(next);
      if (next < 10) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const running = t < 10;

  return (
    <div className="toy ten">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Work done over ten days. One line climbs evenly, the other in jumps. Both finish on day ten.">
        <pattern id="ten-holes" x={X(0) - 13.5} y={Y(1) - 11.5} width="27" height="23" patternUnits="userSpaceOnUse">
          <circle cx="13.9" cy="12.1" r="3" className="ten__hole" />
          <circle cx="13.5" cy="11.5" r="2.8" className="ten__hole" />
        </pattern>
        <rect x={X(0) + 13.5} y={Y(1) - 11.5} width="540" height="230" fill="url(#ten-holes)" />
        <path d={`M34 18V${H - 34}H${W - 14}`} className="ten__axis" />
        {STEADY.slice(1).map((_, i) => (
          <text key={i} x={X(i + 1)} y={H - 10} className="ten__day">
            {i + 1}
          </text>
        ))}
        <text x={-Y(1)} y="22" transform="rotate(-90)" className="ten__day" textAnchor="end">
          done
        </text>
        <Rod values={STEADY} under={values} t={t} data-steady="" />
        <Rod values={values} t={t} />
        <image href="/toys/dot-white.webp" x={X(t) - BEAD / 2} y={Y(valueAt(STEADY, t)) - BEAD / 2} width={BEAD} height={BEAD} />
        <image href="/toys/dot.webp" x={X(t) - BEAD / 2} y={Y(valueAt(values, t)) - BEAD / 2} width={BEAD} height={BEAD} />
      </svg>
      <div className="ten__key" aria-hidden="true">
        <Gears name="consistent" done={valueAt(STEADY, t)}>consistent</Gears>
        <Gears name="intense" done={valueAt(values, t)}>intense</Gears>
      </div>
      <p className="toy__say">{remark(values, t)}</p>
      <button type="button" className="key" onClick={run}>
        {running ? 'Start over' : 'Run another ten days'}
      </button>
    </div>
  );
}
