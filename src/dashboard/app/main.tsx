/** The page itself. It runs in the browser and shows the data that `page.ts` put beside it. */
import { createRoot } from 'react-dom/client';
import 'vizfootprint/ui/styles.css';
import { VizTheme } from 'vizfootprint/ui/theme';

import type { PageData } from '../data.js';
import './page.css';
import { Report } from './Report.js';

const data = JSON.parse(document.getElementById('data')!.textContent!) as PageData;
createRoot(document.getElementById('app')!).render(<VizTheme><Report data={data} /></VizTheme>);
