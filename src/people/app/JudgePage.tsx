import { useEffect, useRef, useState } from 'react';

import { itemsOf, openIn, passOver, press, type Clicks } from '../clicks.js';
import type { JudgeData } from '../judgePage.js';
import { useMe, useShelf } from './me.js';
import { NameField } from './NameField.js';
import { OneAnswer } from './OneAnswer.js';
import { Rules } from './Rules.js';
import { SaveButton } from './SaveButton.js';
import type { ShelfFor } from './shelf.js';

/** The rules and the name first, then one answer at a time, then the end. It always opens at the name, so that nobody sees what somebody else pressed at the same computer. */
export function JudgePage({ data, shelfFor }: { readonly data: JudgeData; readonly shelfFor: ShelfFor }) {
  const { cards, columns, title, page } = data;
  const [me, rename, typed] = useMe(shelfFor);
  const shelf = shelfFor<Clicks>(`${page}/${me.id}`, {});
  const clicks = useShelf(shelf);
  const [at, go] = useState<number | 'rules'>('rules');
  const top = useRef<HTMLHeadingElement>(null);
  const first = useRef(at);
  // A new answer starts at the top, also for people who use the keyboard or have the page read to them.
  useEffect(() => { if (first.current !== at) { first.current = at; scrollTo(0, 0); top.current?.focus(); } }, [at]);

  const open = openIn(clicks, data);
  const pressed = itemsOf(clicks, data).length > 0;
  const card = at === 'rules' ? undefined : cards[at];
  const done = `${String(cards.length - open.length)} of ${String(cards.length)} done`;
  return (
    <main>
      <header><h1 ref={top} tabIndex={-1}>{at === 'rules' ? title : card === undefined ? 'The end' : `Answer ${String(at + 1)} of ${String(cards.length)}`}</h1><span className="soft">{done}</span></header>
      <progress max={cards.length} value={cards.length - open.length} aria-label={done} />
      {at === 'rules' && <><Rules columns={columns} /><NameField name={typed} change={rename} again={pressed} start={() => go(open[0] ?? cards.length)} /></>}
      {card !== undefined && (
        <OneAnswer
          card={card}
          columns={columns}
          said={clicks[card.marks.answer] ?? {}}
          press={(words, said) => shelf.change((now) => press(now, card.marks.answer, words, said))}
          passOver={() => shelf.change((now) => passOver(now, card.marks.answer, columns))}
        />
      )}
      {at !== 'rules' && card === undefined && (
        <div className="card">
          <p>{open.length === 0 ? 'All done, thank you. Now save your verdicts, and send the file back.' : `${String(open.length)} of ${String(cards.length)} still open. You can go back to them, or save what you have.`}</p>
          {open.length > 0 && <button onClick={() => go(open[0]!)}>Go to the first open one</button>}
        </div>
      )}
      {at !== 'rules' && <nav><button disabled={at === 0} onClick={() => go(at - 1)}>Back</button><button onClick={() => go('rules')}>Rules</button><button disabled={card === undefined} onClick={() => go(at + 1)}>Next</button></nav>}
      {at !== 'rules' && <SaveButton about={() => ({ holds: 'verdicts', page, by: me, items: itemsOf(shelf.read(), data) })} not={pressed ? undefined : 'There is nothing to save yet.'} lasts={shelf.lasts()} />}
    </main>
  );
}
