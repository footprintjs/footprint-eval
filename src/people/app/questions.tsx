/** The page for questions. It runs in the browser and shows the data that `questionPage.ts` put beside it. */
import { createRoot } from 'react-dom/client';

import type { QuestionData } from '../questionPage.js';
import './page.css';
import { QuestionPage } from './QuestionPage.js';
import { openShelves } from './shelf.js';

const data = JSON.parse(document.getElementById('data')!.textContent!) as QuestionData;
createRoot(document.getElementById('app')!).render(<QuestionPage data={data} shelfFor={openShelves()} />);
