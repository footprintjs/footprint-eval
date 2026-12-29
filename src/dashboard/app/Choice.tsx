interface Props {
  readonly title: string;
  readonly names: readonly string[];
  readonly chosen: number;
  readonly choose: (at: number) => void;
  /** The ones that cannot be pressed, because nothing is behind them. */
  readonly empty?: readonly number[];
}

/** A row of buttons of which one is pressed. */
export const Choice = ({ title, names, chosen, choose, empty = [] }: Props) => (
  <fieldset>
    <legend>{title}</legend>
    {names.map((name, at) => <button key={name} type="button" aria-pressed={at === chosen} disabled={empty.includes(at)} onClick={() => choose(at)}>{name}</button>)}
  </fieldset>
);
