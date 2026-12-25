import { useEffect, useRef, useState } from 'react';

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
function Face({ mood }) {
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
      {Array.from({ length: 110 }, (_, i) => {
        const [x, y] = [i % 11, Math.floor(i / 11)];
        return <circle key={i} cx={x + 0.5} cy={y + 0.5} r="0.38" data-lit={lit.has(`${x},${y}`) || undefined} />;
      })}
    </svg>
  );
}

export default function TwoUsers() {
  const [v, setV] = useState(50);
  const slider = useRef(null);
  // Someone may have moved it before the page's script was ready
  useEffect(() => setV(+slider.current.value), []);
  const user = v / 100;
  const buyer = 1 - user;
  const line = SAY.find(([to]) => v < to)[1];
  return (
    <div className="toy two">
      <div className="two__pair">
        <figure>
          <Face mood={buyer} />
          <figcaption>
            <b>The buyer</b>
            Signs the cheque. May never open it.
          </figcaption>
        </figure>
        <figure>
          <Face mood={user} />
          <figcaption>
            <b>The end user</b>
            Opens it every day. Wasn't asked.
          </figcaption>
        </figure>
      </div>
      <label className="two__slide">
        <span>big features</span>
        <input ref={slider} type="range" min="0" max="100" value={v} onChange={(e) => setV(+e.target.value)} style={{ '--v': `${v}%` }} aria-label="Who you build for this quarter, from the buyer to the end user" aria-valuetext={line} />
        <span>fewer clicks</span>
      </label>
      <p className="toy__say">{line}</p>
      <dl className="two__bars">
        <div>
          <dt>new sales</dt>
          <dd style={{ '--at': 0.08 + buyer * 0.92 }} />
        </div>
        <div>
          <dt>renewals</dt>
          <dd style={{ '--at': 0.08 + user * 0.92 }} data-b="" />
        </div>
      </dl>
    </div>
  );
}
