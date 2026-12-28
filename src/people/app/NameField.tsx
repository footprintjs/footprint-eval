interface Props {
  readonly name: string;
  readonly change: (name: string) => void;
  /** Somebody with this name was here before. */
  readonly again: boolean;
  readonly start: () => void;
}

/** The person's name, and the button that begins. It stands in the file, so that nobody is counted twice. */
export function NameField({ name, change, again, start }: Props) {
  return (
    <>
      <label className="field">
        <b>Your name</b>
        <input value={name} onChange={({ target }) => change(target.value)} autoComplete="name" />
        <span className="soft">It goes into the file that you send back. If somebody else here has the same name, add something to yours. In this browser every name has its own list, so another name starts empty.</span>
      </label>
      <button className="main" disabled={name.trim() === ''} onClick={start}>{again ? `Go on as ${name.trim()}` : 'Start'}</button>
    </>
  );
}
