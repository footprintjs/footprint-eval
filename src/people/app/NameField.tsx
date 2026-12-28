/** The person's name. It stands in the file, so that nobody is counted twice. */
export function NameField({ name, change }: { readonly name: string; readonly change: (name: string) => void }) {
  return (
    <label className="field">
      <b>Your name</b>
      <input value={name} onChange={({ target }) => change(target.value)} autoComplete="name" />
      <span className="soft">It goes into the file that you send back. If somebody else here has the same name, add something to yours.</span>
    </label>
  );
}
