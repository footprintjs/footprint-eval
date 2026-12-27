import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { Version } from './data.js';
import { dashboardPage } from './page.js';

type Input = { readonly title?: string; readonly versions: readonly Version[] };

/** The dashboard while it runs on this computer. */
export interface Board {
  /** Open this in your browser. */
  readonly url: string;
  /** Puts new evaluations on the page. Reload the page to see them. */
  readonly show: (input: Input) => void;
  readonly close: () => Promise<void>;
}

const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "frame-ancestors 'none'", 'referrer-policy': 'no-referrer' };

/**
 * Shows your evaluations at an address that only this computer can open.
 * It judges nothing again: reloading the page costs nothing, however expensive your strategies are.
 */
export async function serveDashboard(input: Input, { port = 4747 }: { readonly port?: number } = {}): Promise<Board> {
  let page = dashboardPage(input);
  const answer: RequestListener = ({ method, url, headers: { host = '' } }, response) => {
    // A web page elsewhere can point its own name at this computer. It would then ask for its own name, not for this one.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return void response.writeHead(403).end();
    if (method !== 'GET' && method !== 'HEAD') return void response.writeHead(405, { allow: 'GET, HEAD' }).end();
    if (url?.split('?')[0] !== '/') return void response.writeHead(404).end();
    response.writeHead(200, headers).end(method === 'HEAD' ? undefined : page);
  };
  const server = createServer(answer);
  await new Promise<void>((listening, failed) => {
    server.once('error', (error: NodeJS.ErrnoException) => failed(error.code === 'EADDRINUSE' ? new Error(`port ${String(port)} is taken. Give another one, or 0 for any that is free`, { cause: error }) : error));
    server.listen(port, '127.0.0.1', listening);
  });
  // Asked from the server and not written down here, so that this address is the one it really listens on.
  const { address, port: own } = server.address() as AddressInfo;
  let closed: Promise<void> | undefined;
  return {
    url: `http://${address}:${String(own)}/`,
    show: (next) => void (page = dashboardPage(next)),
    close: () => (closed ??= new Promise((done, failed) => {
      server.close((error) => (error ? failed(error) : done()));
      // A browser keeps its connection open for a while, and would keep this waiting.
      server.closeAllConnections();
    })),
  };
}
