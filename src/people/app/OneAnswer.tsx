import { allSaid, type Said } from '../file.js';
import type { JudgeData } from '../judgePage.js';

interface Props {
  readonly card: JudgeData['cards'][number];
  readonly columns: JudgeData['columns'];
  /** What the person said about this answer, by the words of the column. */
  readonly said: Readonly<Record<string, Said>>;
  /** Without a verdict, it takes the last one back. */
  readonly press: (words: string, said: Said | undefined) => void;
  readonly passOver: () => void;
}

const verdicts = allSaid.filter((one) => one !== 'not my subject');

/** One answer with its question, and three buttons for everything that is asked about it. */
export function OneAnswer({ card, columns, said, press, passOver }: Props) {
  const passed = columns.some(({ words }) => said[words] === 'not my subject');
  return (
    <>
      <div className="card">
        {card.before !== undefined && (
          <details open>
            <summary className="soft">Before this, in the same conversation</summary>
            {card.before.map((one, at) => (
              <div key={at}>
                <p className="words soft">Question: {one.question}</p>
                <p className="words soft">Answer: {one.answer === undefined ? 'not known' : one.answer.trim() || 'none'}</p>
              </div>
            ))}
          </details>
        )}
        <p className="soft">Question</p>
        <p className="words">{card.question}</p>
        <p className="soft">Answer</p>
        <p className="words answer">{card.answer}</p>
      </div>
      {columns.map(({ words, asks }) => (
        <fieldset key={words}>
          <legend>{asks}</legend>
          <div className="row">{verdicts.map((one) => <button key={one} aria-pressed={said[words] === one} onClick={() => press(words, said[words] === one ? undefined : one)}>{one}</button>)}</div>
        </fieldset>
      ))}
      <button className="quiet" aria-pressed={passed} onClick={passOver}>Not my subject</button>
    </>
  );
}
