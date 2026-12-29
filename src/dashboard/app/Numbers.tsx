import type { PageNumbers } from '../numbers.js';

/** What every version took. A word such as "slower" stands only where luck would rarely make such a difference. */
export const Numbers = ({ numbers: { heads, rows } }: { readonly numbers: PageNumbers }) => (
  <div className="numbers">
    <table>
      <thead><tr><th>What it took</th>{heads.map((head) => <th key={head}>{head}</th>)}</tr></thead>
      <tbody>
        {rows.map(({ version, cells }) => (
          <tr key={version}>
            <th className="text">{version}</th>
            {cells.map(({ text, word }, at) => <td key={heads[at]}>{text}{word !== undefined && <b className="word">{word}</b>}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
    <p className="note">Calls, tokens and dollars a run are averages over the runs that came to an answer.{rows.length > 1 && ' A word such as “slower” compares with the first version, and stands only where luck would rarely make such a difference.'} None of this changes what is right.</p>
  </div>
);
