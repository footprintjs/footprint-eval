import { useState } from 'react';

import { askedIn, typed, type Draft } from '../draft.js';
import type { Asked } from '../file.js';

interface Props {
  readonly draft: Draft;
  readonly change: (draft: Draft) => void;
  /** What is on the list already. */
  readonly asked: readonly Asked[];
  readonly add: (asked: Asked) => void;
}

/** One question, its right answer, and the words that must be in it. */
export function QuestionForm({ draft, change, asked, add }: Props) {
  const [missing, setMissing] = useState('');
  const field = (name: 'question' | 'rightAnswer' | 'says') => ({ value: draft[name], onChange: ({ target }: { readonly target: { readonly value: string } }) => { setMissing(''); change(typed(draft, name, target.value)); } });
  const submit = (): void => {
    const one = askedIn(draft, asked);
    if (typeof one === 'string') return setMissing(one);
    setMissing('');
    add(one);
  };
  return (
    <div className="card">
      <label className="field"><b>A question from your work</b><textarea rows={2} {...field('question')} /><span className="soft">Write it as you would really ask it.</span></label>
      <label className="field"><b>What is the right answer?</b><textarea rows={2} {...field('rightAnswer')} /><span className="soft">In your own words.</span></label>
      <label className="field"><b>Which words or numbers must be in it?</b><textarea rows={2} {...field('says')} /><span className="soft">One per line, such as a name or an amount. You can leave this empty.</span></label>
      <button className="main" onClick={submit}>Add this question</button>
      <p role="alert">{missing}</p>
    </div>
  );
}
