import { useState } from 'react';

import { draftOf, isBlank, noDraft } from '../draft.js';
import type { Asked } from '../file.js';
import type { QuestionData } from '../questionPage.js';
import type { Me } from './me.js';
import { NameField } from './NameField.js';
import { QuestionForm } from './QuestionForm.js';
import { SaveButton } from './SaveButton.js';
import type { Shelf } from './shelf.js';

/** A form for one question at a time, and the list of those that are there. */
export function QuestionPage({ data, asked: shelf, me: mine }: { readonly data: QuestionData; readonly asked: Shelf<readonly Asked[]>; readonly me: Shelf<Me> }) {
  const [asked, setAsked] = useState(shelf.read);
  const [me, setMe] = useState(mine.read);
  const [draft, setDraft] = useState(noDraft);
  // It stays on the list until the changed one takes its place, so that nothing is lost when the page is closed in between.
  const [changing, setChanging] = useState('');
  const old = isBlank(draft) ? '' : changing;
  const without = (question: string) => (now: readonly Asked[]) => now.filter((one) => one.question !== question);
  const not = me.name.trim() === '' ? 'Please type your name first.' : !isBlank(draft) ? 'The question in the form is not on your list yet. Add it first, or empty the form.' : asked.length === 0 ? 'There is nothing to save yet.' : undefined;
  return (
    <main>
      <header><h1>{data.title}</h1><span className="soft">{asked.length} on your list</span></header>
      <NameField name={me.name} change={(name) => setMe(mine.change((now) => ({ ...now, name })))} />
      <QuestionForm draft={draft} change={setDraft} others={asked.filter(({ question }) => question !== old)} add={(one) => { setAsked(shelf.change((now) => [...without(one.question)(without(old)(now)), one])); setDraft(noDraft); }} />
      {asked.map((one) => (
        <div className="card" key={one.question}>
          <p className="words answer">{one.question}</p>
          <p className="words">{one.rightAnswer}</p>
          {one.says.length > 0 && <p className="soft words">Must be in it: {one.says.join(', ')}</p>}
          <div className="pair">
            <button disabled={!isBlank(draft)} onClick={() => { setChanging(one.question); setDraft(draftOf(one)); scrollTo(0, 0); }}>Change</button>
            <button disabled={one.question === old} onClick={() => setAsked(shelf.change(without(one.question)))}>Remove</button>
          </div>
        </div>
      ))}
      <SaveButton about={{ holds: 'questions', page: data.page, by: { ...me, name: me.name.trim() }, items: asked }} not={not} lasts={shelf.lasts} />
    </main>
  );
}
