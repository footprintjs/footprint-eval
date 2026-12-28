/** The page for verdicts. It runs in the browser and shows the data that `judgePage.ts` put beside it. */
import { createRoot } from 'react-dom/client';

import type { JudgeData } from '../judgePage.js';
import { JudgePage } from './JudgePage.js';
import './page.css';
import { openShelves } from './shelf.js';

const data = JSON.parse(document.getElementById('data')!.textContent!) as JudgeData;
createRoot(document.getElementById('app')!).render(<JudgePage data={data} shelfFor={openShelves()} />);
