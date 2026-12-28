import { useEffect, useRef, useState } from 'react';

import { itemsOf, openIn, passOver, press, type Clicks } from '../clicks.js';
import type { JudgeData } from '../judgePage.js';
import type { Me } from './me.js';
import { NameField } from './NameField.js';
import { OneAnswer } from './OneAnswer.js';
import { Rules } from './Rules.js';
import { SaveButton } from './SaveButton.js';
import type { Shelf } from './shelf.js';

/** The rules first, then one answer at a time, then the end. */
export function JudgePage({ data, clicks: shelf, me: mine }: { readonly data: JudgeData; readonly clicks: Shelf<Clicks>; readonly me: Shelf<Me> }) {
  const { cards, columns, title, page } = data;
  const [clicks, setClicks] = useState(shelf.read);
  const [me, setMe] = useState(mine.read);
  const [open, named] = [openIn(clicks, data), me.name.trim() !== ''];
  const [at, go] = useState<number | 'rules'>(() => (named && open.length < cards.length ? open[0] ?? cards.length : 'rules'));
  const top = useRef<HTMLHeadingElement>(null);
  const first = useRef(at);
  // A new answer starts at the top, also for people who use the keyboard or have the page read to them.
  useEffect(() => { if (first.current !== at) { first.current = at; scrollTo(0, 0); top.current?.focus(); } }, [at]);

  const change = (how: (now: Clicks) => Clicks): void => setClicks(shelf.change(how));
  const card = at === 'rules' ? undefined : cards[at];
  const items = itemsOf(clicks, data);
  const done = `${String(cards.length - open.length)} of ${String(cards.length)} done`;
  return (
    <main>
      <header><h1 ref={top} tabIndex={-1}>{at === 'rules' ? title : card === undefined ? 'The end' : `Answer ${String(at + 1)} of ${String(cards.length)}`}</h1><span className="soft">{done}</span></header>
      <progress max={cards.length} value={cards.length - open.length} aria-label={done} />
      {at === 'rules' && (
        <>
          <Rules columns={columns} />
          <NameField name={me.name} change={(name) => setMe(mine.change((now) => ({ ...now, name })))} />
          <button className="main" disabled={!named} onClick={() => go(open[0] ?? cards.length)}>{open.length === cards.length ? 'Start' : 'Go on'}</button>
        </>
      )}
      {card !== undefined && <OneAnswer card={card} columns={columns} said={clicks[card.marks.answer] ?? {}} press={(words, said) => change((now) => press(now, card.marks.answer, words, said))} passOver={() => change((now) => passOver(now, card.marks.answer, columns))} />}
      {at !== 'rules' && card === undefined && (
        <div className="card">
          <p>{open.length === 0 ? 'All done, thank you. Now save your verdicts, and send the file back.' : `${String(open.length)} of ${String(cards.length)} still open. You can go back to them, or save what you have.`}</p>
          {open.length > 0 && <button onClick={() => go(open[0]!)}>Go to the first open one</button>}
        </div>
      )}
      {at !== 'rules' && <nav><button disabled={at === 0} onClick={() => go(at - 1)}>Back</button><button onClick={() => go('rules')}>Rules</button><button disabled={card === undefined} onClick={() => go(at + 1)}>Next</button></nav>}
      {(at !== 'rules' || items.length > 0) && <SaveButton about={{ holds: 'verdicts', page, by: { ...me, name: me.name.trim() }, items }} not={!named ? 'Please type your name first.' : items.length === 0 ? 'There is nothing to save yet.' : undefined} lasts={shelf.lasts} />}
    </main>
  );
}
