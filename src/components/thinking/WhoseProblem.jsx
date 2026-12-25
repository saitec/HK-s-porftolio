import { useEffect, useRef, useState } from 'react';

/**
 * Four problems land on a PM's desk in their first week. Hand each to whichever team you like.
 * They all come back. The problems and the refrain are from Shreyas's 2020 interview with
 * Nirant Kasliwal.
 */
const PROBLEMS = [
  { text: "Engineering hit something nobody expected. The release is late.", back: "that's your problem", tilt: -2, color: '#f5c42c' },
  { text: "Customers aren't biting. Sales is out of ideas.", back: "that's your problem", tilt: 1.6, color: '#ff9cc4' },
  { text: "Demo's tomorrow. There are no slides. Marketing is slammed.", back: "that's still your problem", tilt: -1.2, color: '#9fdc6c' },
  { text: 'It needs doing. Nobody can say whose job it is.', back: "then it's yours", tilt: 2.2, color: '#8ecbff' },
];
const DESKS = [
  { id: 'eng', name: 'Engineering' },
  { id: 'sales', name: 'Sales' },
  { id: 'mkt', name: 'Marketing' },
  { id: 'you', name: 'You, the PM' },
];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export default function WhoseProblem() {
  const [at, setAt] = useState(0);
  const [piled, setPiled] = useState([]);
  const [says, setSays] = useState('');
  const [busy, setBusy] = useState(false);
  const note = useRef(null);
  const desks = useRef({});
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => (alive.current = false);
  }, []);

  const problem = PROBLEMS[at];
  const done = at >= PROBLEMS.length;

  const give = async (desk) => {
    if (busy || done) return;
    setBusy(true);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = note.current.getBoundingClientRect();
    const to = (id) => {
      const box = desks.current[id].getBoundingClientRect();
      return [box.left + box.width / 2 - (from.left + from.width / 2), box.top + box.height / 2 - (from.top + from.height / 2)];
    };
    const [yx, yy] = to('you');
    const end = `translate(${yx}px, ${yy}px) rotate(${problem.tilt * 3}deg) scale(0.24)`;
    if (!still) {
      if (desk === 'you') {
        await note.current.animate([{ transform: `rotate(${problem.tilt}deg)` }, { transform: end }], { duration: 460, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }).finished;
      } else {
        const [dx, dy] = to(desk);
        const there = `translate(${dx}px, ${dy}px) rotate(${-problem.tilt * 2}deg) scale(0.3)`;
        await note.current.animate([{ transform: `rotate(${problem.tilt}deg)` }, { transform: there }], { duration: 420, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }).finished;
        desks.current[desk].animate([{ translate: '0 0' }, { translate: '-5px 0' }, { translate: '5px 0' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 300 });
        await wait(330);
        const mid = `translate(${(dx + yx) / 2}px, ${Math.min(dy, yy) - 90}px) rotate(200deg) scale(0.4)`;
        await note.current.animate([{ transform: there }, { transform: mid }, { transform: end.replace(`rotate(${problem.tilt * 3}deg)`, `rotate(${360 + problem.tilt * 3}deg)`) }], { duration: 620, easing: 'ease-in-out', fill: 'forwards' }).finished;
      }
    }
    if (!alive.current) return;
    setPiled((before) => [...before, problem]);
    setSays(desk === 'you' ? "yep. you've done this before" : problem.back);
    setAt((before) => before + 1);
    setBusy(false);
  };

  const again = () => {
    setAt(0);
    setPiled([]);
    setSays('');
  };

  return (
    <div className="toy whose">
      <div className="whose__top">
        {done ? (
          <div className="whose__end">
            <p className="toy__big">4 out of 4.</p>
            <p>Congratulations, you're a product manager.</p>
            <button type="button" className="grain-button" onClick={again}>
              Do next week
            </button>
          </div>
        ) : (
          <div key={at} ref={note} className="whose__note" style={{ '--c': problem.color, transform: `rotate(${problem.tilt}deg)` }}>
            {problem.text}
          </div>
        )}
      </div>
      <p className="whose__says" role="status" key={`${says}${at}`}>
        {says}
      </p>
      <div className="whose__desks" role="group" aria-label="Whose problem is it?">
        {DESKS.map((desk) => (
          <button key={desk.id} type="button" ref={(el) => (desks.current[desk.id] = el)} className="whose__desk" data-you={desk.id === 'you' || undefined} disabled={done} aria-disabled={busy || undefined} onClick={() => give(desk.id)}>
            <span className="whose__pile" aria-hidden="true">
              {desk.id === 'you' && piled.map((p, i) => <i key={i} style={{ '--c': p.color, rotate: `${p.tilt * 4}deg`, translate: `${(i - 1.5) * 13}px ${(i % 2) * -4}px` }} />)}
            </span>
            {desk.name}
          </button>
        ))}
      </div>
    </div>
  );
}
