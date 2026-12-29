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
    <p className="note">
      In the averages every question counts the same, and a run that broke off or was stopped counts like a usual one, or with what it had taken by then when that is more.
      {rows.length > 1 && ' A word such as “slower” compares with the first version, every question only with itself, and stands only where luck would rarely make such a difference.'}
      {rows.length > 2 && ' With several versions, one of them gets such a word by luck more easily.'}
      {' '}None of this changes what is right.
    </p>
  </div>
);
