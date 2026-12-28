import { useState } from 'react';

import { draftOf, isBlank, noDraft, putIn, without, type Draft } from '../draft.js';
import type { Asked } from '../file.js';
import type { QuestionData } from '../questionPage.js';
import { useMe, useShelf } from './me.js';
import { NameField } from './NameField.js';
import { QuestionForm } from './QuestionForm.js';
import { SaveButton } from './SaveButton.js';
import type { ShelfFor } from './shelf.js';

/** The name first, then a form for one question at a time, and the list of those that are there. */
export function QuestionPage({ data, shelfFor }: { readonly data: QuestionData; readonly shelfFor: ShelfFor }) {
  const [me, rename, typed] = useMe(shelfFor);
  const [started, setStarted] = useState(false);
  const shelf = shelfFor<readonly Asked[]>(`${data.page}/${me.id}`, []);
  const asked = useShelf(shelf);
  // A half-written question is kept too. In two tabs, each one shows its own.
  const half = shelfFor<Draft>(`${data.page}/${me.id}/half`, noDraft);
  const [draft, setDraft] = useState(noDraft);
  const write = (next: Draft): void => { setDraft(next); half.change(() => next); };
  if (!started) {
    return (
      <main>
        <header><h1>{data.title}</h1></header>
        <div className="card"><p>Write questions from your work, each with its right answer. At the end you save them as one file, and send it back.</p></div>
        <NameField name={typed} change={rename} again={asked.length > 0 || !isBlank(half.read())} start={() => { setDraft(half.read()); setStarted(true); }} />
      </main>
    );
  }
  const not = !isBlank(draft) ? 'The question in the form is not on your list yet. Add it first, or empty the form.' : asked.length === 0 ? 'There is nothing to save yet.' : undefined;
  return (
    <main>
      <header><h1>{data.title}</h1><span className="soft">{asked.length} on your list</span></header>
      <QuestionForm draft={draft} change={write} asked={asked} add={(one) => { shelf.change((now) => putIn(now, one, draft.insteadOf)); write(noDraft); }} />
      {asked.map((one) => (
        <div className="card" key={one.question}>
          <p className="words answer">{one.question}</p>
          <p className="words">{one.rightAnswer}</p>
          {one.says.length > 0 && <p className="soft words">Must be in it: {one.says.join(', ')}</p>}
          <div className="pair">
            <button disabled={!isBlank(draft)} onClick={() => { write(draftOf(one)); scrollTo(0, 0); }}>Change</button>
            <button disabled={one.question === draft.insteadOf} onClick={() => shelf.change((now) => without(now, one.question))}>Remove</button>
          </div>
        </div>
      ))}
      <SaveButton about={() => ({ holds: 'questions', page: data.page, by: me, items: shelf.read() })} not={not} lasts={shelf.lasts()} />
      <nav><button onClick={() => setStarted(false)}>Not {me.name}?</button></nav>
    </main>
  );
}
