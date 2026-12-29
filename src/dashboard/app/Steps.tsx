import type { PageTook } from '../numbers.js';

/** What one run did, in order: every call of the model and of a tool, with what it was asked for and how long it took. */
export const Steps = ({ took: { sum, steps } }: { readonly took: PageTook }) =>
  steps.length === 0 ? <p className="note">{sum}</p> : (
    <details className="steps">
      <summary>{sum}</summary>
      <ol>{steps.map(({ what, about, end }, at) => <li key={at}><b className="text">{what}</b> <span className="text">{about}</span> <i>{end}</i></li>)}</ol>
    </details>
  );
