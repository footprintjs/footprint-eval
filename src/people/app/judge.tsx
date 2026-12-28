/** The page for verdicts. It runs in the browser and shows the data that `judgePage.ts` put beside it. */
import { createRoot } from 'react-dom/client';

import type { Clicks } from '../clicks.js';
import type { JudgeData } from '../judgePage.js';
import { JudgePage } from './JudgePage.js';
import { myShelf } from './me.js';
import './page.css';
import { shelfFor } from './shelf.js';

const data = JSON.parse(document.getElementById('data')!.textContent!) as JudgeData;
createRoot(document.getElementById('app')!).render(<JudgePage data={data} clicks={shelfFor<Clicks>(data.page, {})} me={myShelf()} />);
