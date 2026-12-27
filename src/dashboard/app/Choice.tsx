interface Props {
  readonly title: string;
  readonly names: readonly string[];
  readonly chosen: number;
  readonly choose: (at: number) => void;
}

/** A row of buttons of which one is pressed. */
export const Choice = ({ title, names, chosen, choose }: Props) => (
  <fieldset>
    <legend>{title}</legend>
    {names.map((name, at) => <button key={name} type="button" aria-pressed={at === chosen} onClick={() => choose(at)}>{name}</button>)}
  </fieldset>
);
