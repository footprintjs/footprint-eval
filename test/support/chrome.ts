/** A real Chrome of its own, with a profile that is thrown away. It opens files from disk and has no network. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';

const places = [process.env['CHROME_PATH'], '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];
/** Where Chrome is on this computer, if it is there. */
export const chromePath = places.find((path) => path !== undefined && existsSync(path));

type Bag = Readonly<Record<string, unknown>>;
interface Message { readonly id?: number; readonly sessionId?: string; readonly method?: string; readonly params?: Bag; readonly result?: Bag; readonly error?: Bag }

/** One page in one tab. A button is named by its words, and `nth` picks one of several. */
export interface Tab {
  readonly text: () => Promise<string>;
  readonly pressed: () => Promise<readonly string[]>;
  readonly press: (words: string, nth?: number) => Promise<void>;
  readonly type: (field: string, text: string) => Promise<void>;
  /** Waits until this is true in the page. */
  readonly until: (expression: string) => Promise<void>;
  readonly run: (expression: string) => Promise<unknown>;
  /** What the page asked the network for, and what went wrong in it. */
  readonly asked: () => readonly string[];
  readonly faults: () => readonly string[];
  readonly close: () => Promise<void>;
}
/** One person's browser: what it keeps is not seen by another one. */
export interface Browser {
  readonly open: (path: string, before?: string) => Promise<Tab>;
  /** The files that were saved, by name. Waits until there are so many. */
  readonly saved: (count: number) => Promise<readonly { readonly name: string; readonly content: unknown }[]>;
}

const inPage = {
  button: (words: string, nth: number) => `(() => { const all = [...document.querySelectorAll('button')].filter((one) => one.textContent === ${JSON.stringify(words)}); const one = all[${String(nth)}]; if (!one) throw new Error('no button ' + ${JSON.stringify(words)} + ' in: ' + document.body.innerText); if (one.disabled) throw new Error('cannot press ' + ${JSON.stringify(words)}); one.scrollIntoView({ block: 'center' }); const { x, y, width, height } = one.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; })()`,
  field: (label: string) => `(() => { const one = [...document.querySelectorAll('label')].find((each) => each.querySelector('b').textContent === ${JSON.stringify(label)}); const field = one.querySelector('input, textarea'); field.focus(); field.select(); })()`,
  until: (expression: string) => `new Promise((yes, no) => { const end = Date.now() + 5000; const look = () => (${expression}) ? yes(true) : Date.now() > end ? no(new Error('never came: ' + document.body.innerText)) : setTimeout(look, 10); look(); })`,
};

/** Chrome puts an empty file there first, and fills it a moment later. */
function whole(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
}

// A tab behind another one must not be slowed down, or a busy computer fails the test.
const options = ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];

export async function startChrome(): Promise<{ readonly person: () => Promise<Browser>; readonly stop: () => Promise<void> }> {
  const folder = mkdtempSync(join(tmpdir(), 'footprint-eval-chrome-'));
  // It listens on a pipe. When this process ends in any way, the pipe breaks and Chrome ends too.
  const chrome = spawn(chromePath!, [...options, `--user-data-dir=${join(folder, 'profile')}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [toChrome, fromChrome] = [chrome.stdio[3] as Writable, chrome.stdio[4] as Readable];
  const [waiting, seen] = [new Map<number, (message: Message) => void>(), [] as Message[]];
  let [last, rest, ended] = [0, '', false];
  const end = (): void => { ended = true; for (const answer of waiting.values()) answer({ error: { message: 'Chrome has ended' } }); };
  const gone = new Promise<void>((yes) => { for (const how of ['exit', 'error']) chrome.once(how, () => { end(); yes(); }); });
  toChrome.on('error', end);
  fromChrome.setEncoding('utf8').on('data', (more: string) => {
    const parts = `${rest}${more}`.split('\0');
    rest = parts.pop()!;
    for (const message of parts.map((part) => JSON.parse(part) as Message)) {
      if (message.id === undefined) seen.push(message);
      else waiting.get(message.id)!(message);
      if (message.id !== undefined) waiting.delete(message.id);
    }
  });
  const send = (method: string, params: Bag = {}, sessionId?: string) => new Promise<Bag>((yes, no) => {
    const answer = ({ result, error }: Message): void => (error ? no(new Error(`${method}: ${JSON.stringify(error)}`)) : yes(result!));
    if (ended) return answer({ error: { message: 'Chrome has ended' } });
    waiting.set(++last, answer);
    toChrome.write(`${JSON.stringify({ id: last, method, params, sessionId })}\0`);
  });
  const stop = async (): Promise<void> => {
    await send('Browser.close').catch(() => undefined);
    await gone;
    rmSync(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
  };
  await send('Browser.getVersion').catch(async (error: unknown) => { await stop(); throw error; });

  async function open(browserContextId: string, path: string, before?: string): Promise<Tab> {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })) as { sessionId: string };
    const to = (method: string, params?: Bag) => send(method, params, sessionId);
    const run = async (expression: string): Promise<unknown> => {
      const { result, exceptionDetails } = (await to('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })) as { result: { value?: unknown }; exceptionDetails?: { exception?: { description?: string } } };
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? 'the page failed');
      return result.value;
    };
    const until = async (expression: string): Promise<void> => { await run(inPage.until(expression)); };
    const own = (method: string) => seen.filter((one) => one.sessionId === sessionId && one.method === method).map(({ params }) => params!);
    for (const part of ['Page', 'Runtime', 'Network', 'Log']) await to(`${part}.enable`);
    await to('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    if (before !== undefined) await to('Page.addScriptToEvaluateOnNewDocument', { source: before });
    await to('Page.navigate', { url: pathToFileURL(path).href });
    await until(`document.readyState === 'complete' && document.querySelector('button')`);
    return {
      run,
      until,
      text: async () => String(await run('document.body.innerText')),
      pressed: async () => (await run(`[...document.querySelectorAll('[aria-pressed=true]')].map((one) => one.textContent)`)) as string[],
      press: async (words, nth = 0) => {
        const place = (await run(inPage.button(words, nth))) as Bag;
        for (const type of ['mousePressed', 'mouseReleased']) await to('Input.dispatchMouseEvent', { type, ...place, button: 'left', clickCount: 1 });
      },
      type: async (field, text) => { await run(inPage.field(field)); await (text === '' ? to('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 }) : to('Input.insertText', { text })); },
      asked: () => own('Network.requestWillBeSent').map(({ request }) => (request as { url: string }).url),
      faults: () => [...own('Runtime.exceptionThrown'), ...own('Log.entryAdded').filter(({ entry }) => (entry as { level: string }).level === 'error')].map((one) => JSON.stringify(one)),
      close: async () => { await send('Target.closeTarget', { targetId }); },
    };
  }

  return {
    person: async () => {
      const { browserContextId } = (await send('Target.createBrowserContext')) as { browserContextId: string };
      const downloads = join(folder, browserContextId);
      mkdirSync(downloads);
      await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId, downloadPath: downloads, eventsEnabled: true });
      return {
        open: (path, before) => open(browserContextId, path, before),
        saved: async (count) => {
          for (let tries = 0; ; tries += 1) {
            const files = readdirSync(downloads).filter((name) => name.endsWith('.json')).sort().map((name) => ({ name, content: whole(join(downloads, name)) }));
            if (files.length >= count && files.every(({ content }) => content !== undefined)) return files;
            if (tries > 500) throw new Error(`only ${String(files.length)} of ${String(count)} files were saved`);
            await new Promise((next) => setTimeout(next, 10));
          }
        },
      };
    },
    stop,
  };
}
