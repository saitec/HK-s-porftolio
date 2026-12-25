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

function Face({ mood, skin, hair, children }) {
  // mood runs from 0 (grim) to 1 (delighted): the mouth bends and the brows lift with it
  const bend = (mood - 0.44) * 34;
  // Brows: inner ends down when cross, the whole brow up when pleased
  const tilt = Math.min(0, (mood - 0.6) * 9);
  const lift = 46 - Math.max(0, mood - 0.5) * 9;
  return (
    <svg viewBox="0 0 120 130" className="face" aria-hidden="true">
      <path d="M14 130c2-26 20-36 46-36s44 10 46 36Z" fill={hair} />
      {children}
      <ellipse cx="60" cy="60" rx="33" ry="38" fill={skin} />
      <path d="M27 55c-3-34 14-44 34-44s36 10 32 44c-6-10-9-19-14-22-14 5-34 4-42-1-4 5-6 13-10 23Z" fill={hair} />
      <g stroke="#2b2320" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d={`M39 ${lift + tilt}Q46 ${lift - mood * 5} 53 ${lift - tilt}`} />
        <path d={`M67 ${lift - tilt}Q74 ${lift - mood * 5} 81 ${lift + tilt}`} />
        <path d={`M45 78q15 ${bend} 30 0`} strokeWidth="4" />
      </g>
      <circle cx="47" cy="60" r="4" fill="#2b2320" />
      <circle cx="73" cy="60" r="4" fill="#2b2320" />
      {mood > 0.75 && (
        <g fill="#ff7a66" opacity=".5">
          <circle cx="38" cy="71" r="6" />
          <circle cx="82" cy="71" r="6" />
        </g>
      )}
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
          <Face mood={buyer} skin="#c98d62" hair="#33343d">
            <path d="M46 96l14 17 14-17 5 34H41Z" fill="#fff" />
            <path d="M57 106h6l4 24H53Z" fill="#c8382c" />
          </Face>
          <figcaption>
            <b>The buyer</b>
            Signs the cheque. May never open it.
          </figcaption>
        </figure>
        <figure>
          <Face mood={user} skin="#a86d48" hair="#5b3a8c">
            <path d="M44 100q16 16 32 0" fill="none" stroke="#8d6bd0" strokeWidth="6" strokeLinecap="round" />
          </Face>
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
