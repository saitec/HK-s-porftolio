import { useEffect, useRef, useState } from 'react';
import { coil } from '@/lib/coil';
import { Drive } from '@/lib/cursors/drive';
import { calm } from '@/lib/drag';
import { takesTurns } from '@/lib/mech';

/**
 * Walter Gilbert's rule, as Shreyas heard it: only pick something if you'd give it eight years.
 * Type a thing and see where the years go. The stages are Shreyas's own, from "A Sunday
 * morning with a Nobel laureate" (2019): two years to learn it, two to deliver, two to five to do
 * something new.
 */
const STAGES = [
  { from: 0, to: 2, text: 'learning the basics', color: 'clear' },
  { from: 2, to: 4, text: 'delivering what people expect', color: 'aqua' },
  { from: 4, to: 9, text: 'maybe doing something new', color: 'orange' },
];
const IDEAS = ['product management', 'the violin', 'pottery', 'a startup', 'sourdough', 'Rust'];

/** How long the spring is with the ball sitting on it, and where that puts the ball */
const REST = 24;
const SEAT = 13;

/** Eight years to roll along. A yes lets the ball go; a no sends it home */
function useTrack(answer) {
  const track = useRef(null);
  const works = useRef(null);
  useEffect(() => {
    const still = calm();
    const ball = track.current.querySelector('b');
    const [draw, soften] = [...track.current.querySelectorAll('canvas')].map((canvas) => coil(canvas, 6));
    const place = () => {
      const end = track.current.clientWidth - 25 - REST;
      // It sits on the spring, or it's on its way
      const seat = SEAT + REST + push.spring.x;
      const at = Math.max(seat, seat + (end - seat) * roll.spring.x);
      // The spring at the far end gives when it lands
      const hit = Math.max(0, Math.min(12, (at - end) * 0.7));
      ball.style.setProperty('--x', `${(Math.min(at, end + hit) - 3.4).toFixed(2)}px`);
      // It rolls over a pair of gears on the way, and turns them
      track.current.style.setProperty('--go', `${((at - seat) * 5).toFixed(1)}deg`);
      soften(REST - 4 - hit);
      track.current.style.setProperty('--hit', `${hit.toFixed(2)}px`);
      draw(REST - 4 + push.spring.x);
      track.current.style.setProperty('--plate', `${(seat - 6).toFixed(2)}px`);
    };
    let ready = false;
    const show = () => ready && place();
    const push = new Drive(0, 300, 9, show, still);
    const roll = new Drive(0, 9, 4.6, show, still);
    ready = true;
    place();
    const watch = new ResizeObserver(place);
    watch.observe(track.current);
    takesTurns(track.current, 2.6, () => push.to(-10), () => push.to(0, 60));
    works.current = { push, roll };
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const { push, roll } = works.current;
    if (answer === 'yes') {
      push.to(0, 160);
      roll.to(1, 1.2);
    } else {
      roll.to(0);
      if (answer === 'no') push.to(0, -190);
    }
  }, [answer]);
  return track;
}

export default function EightYears() {
  const [thing, setThing] = useState('');
  const [answer, setAnswer] = useState(null);
  const [year, setYear] = useState(2026);
  const [idea, setIdea] = useState(0);
  const box = useRef(null);
  const track = useTrack(answer);
  useEffect(() => {
    setYear(new Date().getFullYear());
    // Someone may have typed before the page's script was ready
    setThing(box.current.value);
  }, []);
  const name = thing.trim() || IDEAS[idea];
  const say = {
    yes: `Good. The basics of ${name} are due in ${year + 2}. Off you go.`,
    no: `Great, you just saved eight years. What else have you got?`,
  }[answer];

  return (
    <div className="toy eight">
      <label className="eight__ask">
        <span>I'm thinking of taking up</span>
        <input
          ref={box}
          type="text"
          value={thing}
          maxLength={32}
          placeholder={IDEAS[idea]}
          autoComplete="off"
          onChange={(e) => {
            setThing(e.target.value);
            setAnswer(null);
          }}
        />
      </label>
      <div ref={track} className="eight__track" aria-hidden="true" data-track>
        {STAGES.map((stage) => (
          <i key={stage.from} style={{ '--pic': `url(/toys/pill-${stage.color}.webp)` }} />
        ))}
        <span className="is-mount">
          <img className="sprite" src="/toys/m-collar.webp" alt="" style={{ '--m': 0.5, '--mh': 0.3 }} />
        </span>
        <span className="is-mount">
          <img className="sprite" src="/toys/m-collar.webp" alt="" style={{ '--m': 0.5, '--mh': 0.3 }} />
        </span>
        <canvas />
        <canvas />
        {[0, 1].map((side) => (
          <span key={side} className="is-plate">
            <img className="sprite" src="/toys/plate.webp" alt="" style={{ '--m': 1, '--mh': 0.3 }} />
          </span>
        ))}
        {/* The first two stages end after 2 and 4 of 9 years, with 4px between them */}
        {['calc((100% - 8px) * 2 / 9 + 2px)', 'calc((100% - 8px) * 4 / 9 + 6px)'].map((at) => (
          <span key={at} className="is-sleeve" style={{ '--at': at }}>
            <img className="sprite" src="/toys/sleeve.webp" alt="" style={{ '--m': 0.4286, '--mh': 0.1364 }} />
          </span>
        ))}
        <em>
          <img src="/toys/gear-white.webp" alt="" />
          <img src="/toys/gear-steel.webp" alt="" />
        </em>
        <b>
          <img className="sprite" src="/toys/ball.webp" alt="" style={{ '--m': 0.4286 }} />
        </b>
      </div>
      <ol className="eight__years">
        {STAGES.map((stage) => (
          <li key={stage.from}>
            <b>
              {year + stage.from} to {year + stage.to}
            </b>
            {stage.text}
          </li>
        ))}
      </ol>
      <p className="toy__say" role="status">
        {say ?? `Would you give ${name} eight years?`}
      </p>
      <div className="eight__buttons">
        <button type="button" className="key" onClick={() => setAnswer('yes')}>
          Yes, all eight
        </button>
        <button
          type="button"
          className="key"
          onClick={() => {
            setAnswer('no');
            setThing('');
            setIdea((i) => (i + 1) % IDEAS.length);
          }}
        >
          Oh. No
        </button>
      </div>
    </div>
  );
}
