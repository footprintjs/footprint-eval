import { useState } from 'react';

import { fileOf, nameFor } from '../clicks.js';
import type { Returned } from '../file.js';
import { download } from './download.js';

interface Props<Item> {
  /** What goes into the file. It is read again when the button is pressed, because the page may be open twice. */
  readonly about: () => Omit<Returned<Item>, 'format' | 'savedAt'>;
  /** Why it cannot be saved now. */
  readonly not?: string | undefined;
  readonly lasts: boolean;
}

/** Saves everything as one file, and says what to do with it. */
export function SaveButton<Item>({ about, not, lasts }: Props<Item>) {
  // What was saved last. When something changes afterwards, the message goes away.
  const [saved, setSaved] = useState({ what: '', file: '' });
  const save = (): void => {
    const [all, now] = [about(), new Date()];
    const file = nameFor(all.holds, all.by.name, now);
    download(file, fileOf(all, now));
    setSaved({ what: JSON.stringify(all), file });
  };
  return (
    <div className="save">
      <button className="main" disabled={not !== undefined} onClick={save}>Save my {about().holds}</button>
      <p role="status">
        {not ?? (saved.what === JSON.stringify(about()) ? <><b>Saved.</b> Look for {saved.file} in your downloads, and send it back to the person who gave you this page.</> : lasts ? 'You can stop and go on later in this browser. Nothing is sent by itself.' : 'This browser forgets everything when you close the page. Save before you close it.')}
      </p>
    </div>
  );
}
