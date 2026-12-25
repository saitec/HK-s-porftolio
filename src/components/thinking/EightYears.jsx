import { useEffect, useRef, useState } from 'react';

/**
 * Walter Gilbert's rule, as Shreyas heard it: only pick something if you'd give it eight years.
 * Type a thing and see where the years go. The stages are Shreyas's own, from "A Sunday
 * morning with a Nobel laureate" (2019): two years to learn it, two to deliver, two to five to do
 * something new.
 */
const STAGES = [
  { from: 0, to: 2, text: 'learning the basics', color: 'var(--sky-ink)' },
  { from: 2, to: 4, text: 'delivering what people expect', color: 'var(--sky-glint)' },
  { from: 4, to: 9, text: 'maybe doing something new', color: '#9fdc6c' },
];
const IDEAS = ['product management', 'the violin', 'pottery', 'a startup', 'sourdough', 'Rust'];

export default function EightYears() {
  const [thing, setThing] = useState('');
  const [answer, setAnswer] = useState(null);
  const [year, setYear] = useState(2026);
  const [idea, setIdea] = useState(0);
  const box = useRef(null);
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
      <ol className="eight__years">
        {STAGES.map((stage) => (
          <li key={stage.from} style={{ '--span': stage.to - stage.from, '--c': stage.color }}>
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
        <button type="button" className="grain-button" onClick={() => setAnswer('yes')}>
          Yes, all eight
        </button>
        <button
          type="button"
          className="grain-button"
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
