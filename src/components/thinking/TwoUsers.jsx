import { useEffect, useRef, useState } from 'react';
import { coil } from '@/lib/coil';

/**
 * Enterprise software has two users: the one who signs and the one who logs in. Slide what you
 * build between them and watch their faces. The rule is from "Know thy user" (2021).
 */
const SAY = [
  [14, "They signed. Nobody has logged in. Enjoy it until renewal."],
  [38, "Sales is thrilled. The users have a group chat about you."],
  [62, "Both are a little annoyed. This is called balance."],
  [86, "Users are telling their friends. Their friends can't sign cheques."],
  [101, "People love it. Nobody ever bought it."],
];

/**
 * A face on a little screen, eleven dots by nine. mood runs from 0 (grim) to 1 (delighted): the
 * mouth bends a dot at a time.
 */
function Face({ mood, name }) {
  const bend = Math.round((mood - 0.5) * 5);
  const lit = new Set(['2,2', '3,2', '2,3', '3,3', '7,2', '8,2', '7,3', '8,3']);
  // Cross: the brows come down over the eyes' inner corners
  if (mood < 0.3) ['3,2', '7,2'].forEach((dot) => lit.delete(dot));
  for (let x = 1; x <= 9; x++) {
    const out = Math.abs(x - 5) / 4;
    lit.add(`${x},${Math.min(8, Math.max(5, Math.round(6.5 + bend * (0.5 - out ** 1.6))))}`);
  }
  return (
    <svg viewBox="0 0 11 10" className="face" aria-hidden="true">
      {/* Little lamps: a hole in the dark, or a bulb with its light in the middle */}
      <defs>
        <radialGradient id={`${name}-off`} cx="0.42" cy="0.36" r="0.7">
          <stop offset="0" stopColor="#0c0d0c" />
          <stop offset="0.62" stopColor="#1b1d1b" />
          <stop offset="1" stopColor="#474a47" />
        </radialGradient>
        <radialGradient id={`${name}-on`} cx="0.4" cy="0.34" r="0.72">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.38" stopColor={name === 'buyer' ? '#a6ffc9' : '#ffb48f'} />
          <stop offset="1" stopColor={name === 'buyer' ? '#1fc96e' : '#f0500f'} />
        </radialGradient>
      </defs>
      {Array.from({ length: 110 }, (_, i) => {
        const [x, y] = [i % 11, Math.floor(i / 11)];
        const on = lit.has(`${x},${y}`);
        return <circle key={i} cx={x + 0.5} cy={y + 0.5} r="0.38" fill={`url(#${name}-${on ? 'on' : 'off'})`} data-lit={on || undefined} />;
      })}
    </svg>
  );
}

export default function TwoUsers() {
  const [v, setV] = useState(50);
  const slider = useRef(null);
  // Someone may have moved it before the page's script was ready
  useEffect(() => setV(+slider.current.value), []);
  const wire = useRef(null);
  const draw = useRef(null);
  useEffect(() => {
    draw.current ??= coil(wire.current, Math.round(slider.current.clientWidth / 10), 7, 2.1);
    // From the stop to the back of the thumb
    const pull = () => draw.current((slider.current.value / 100) * (slider.current.clientWidth - 34) + 3);
    pull();
    const watch = new ResizeObserver(pull);
    watch.observe(slider.current);
    return () => watch.disconnect();
  }, [v]);
  const user = v / 100;
  const buyer = 1 - user;
  const line = SAY.find(([to]) => v < to)[1];
  return (
    <div className="toy two">
      <div className="two__pair">
        <figure>
          <Face mood={buyer} name="buyer" />
          <figcaption>
            <b>The buyer</b>
            Signs the cheque. May never open it.
          </figcaption>
        </figure>
        <figure>
          <Face mood={user} name="user" />
          <figcaption>
            <b>The end user</b>
            Opens it every day. Wasn't asked.
          </figcaption>
        </figure>
      </div>
      <label className="two__slide">
        <canvas ref={wire} aria-hidden="true" />
        {[0, 1].map((i) => (
          <i key={i} className="two__stop" aria-hidden="true">
            <img className="sprite" src="/toys/m-collar.webp" alt="" style={{ '--m': 0.5, '--mh': 0.3 }} />
          </i>
        ))}
        <span>big features</span>
        <input ref={slider} type="range" min="0" max="100" value={v} onChange={(e) => setV(+e.target.value)} style={{ '--v': `${v}%` }} aria-label="Who you build for this quarter, from the buyer to the end user" aria-valuetext={line} />
        <span>fewer clicks</span>
      </label>
      <p className="toy__say">{line}</p>
      <dl className="two__bars">
        <div>
          <dt>new sales</dt>
          <dd style={{ '--at': 0.08 + buyer * 0.92 }}><span><i data-whole="" /></span></dd>
        </div>
        <div>
          <dt>renewals</dt>
          <dd style={{ '--at': 0.08 + user * 0.92 }} data-b=""><span><i data-whole="" /></span></dd>
        </div>
      </dl>
    </div>
  );
}
