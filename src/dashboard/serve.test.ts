import { request } from 'node:http';
import { connect } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

import { serveDashboard, type Board, type Version } from './index.js';

const evaluation = { cases: [], columns: [], counts: { 'right': 0, 'wrong': 0, 'not tested': 0, 'contradiction': 0 }, honesty: { wrong: 0, warnedWhenWrong: 0, right: 0, warnedWhenRight: 0 }, refused: [], unmatched: [] };
const versions: readonly Version[] = [{ name: 'A', evaluation }];
const open: Board[] = [];
const serve = async (title: string, port = 0): Promise<Board> => {
  const board = await serveDashboard({ title, versions }, { port });
  open.push(board);
  return board;
};
afterEach(async () => void (await Promise.all(open.splice(0).map((board) => board.close()))));

/** `fetch` does not let anyone choose the host, and that is what one of these tests is about. */
const ask = (url: string, { host = new URL(url).host, method = 'GET' } = {}) =>
  new Promise<{ status: number; text: string; headers: Readonly<Record<string, unknown>> }>((done, failed) => {
    request(url, { method, headers: { host } }, (response) => {
      let text = '';
      response.on('data', (part: Buffer) => (text += part.toString())).on('end', () => done({ status: response.statusCode!, text, headers: response.headers }));
    }).on('error', failed).end();
  });

describe('the dashboard on this computer', () => {
  it('shows the page, and the next one after a reload', async () => {
    const board = await serve('First');
    expect(await ask(board.url)).toMatchObject({ status: 200, text: expect.stringContaining('<title>First</title>') });
    board.show({ title: 'Second', versions });
    expect((await ask(`${board.url}?again`)).text).toContain('<title>Second</title>');
  });
  it('keeps the page it has when the next one is refused', async () => {
    const board = await serve('First');
    expect(() => board.show({ versions: [] })).toThrow('at least one version');
    expect((await ask(board.url)).text).toContain('<title>First</title>');
  });
  it('is only for this computer, and stays out of caches and frames', async () => {
    const { url } = await serve('x');
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    const { headers } = await ask(url);
    expect(headers).toMatchObject({ 'cache-control': 'no-store', 'content-security-policy': "frame-ancestors 'none'", 'x-content-type-options': 'nosniff' });
    expect(headers).not.toHaveProperty('access-control-allow-origin');
  });
  it('answers no web page that points its own name at this computer', async () => {
    const { url } = await serve('x');
    const { port } = new URL(url);
    for (const host of [`evil.example:${port}`, `127.0.0.1.evil.example:${port}`, `localhost.evil.example`, 'x@127.0.0.1']) expect(await ask(url, { host })).toMatchObject({ status: 403, text: '' });
    expect((await ask(url, { host: `localhost:${port}` })).status).toBe(200);
  });
  it('has one page, and only to read', async () => {
    const { url } = await serve('x');
    expect((await ask(`${url}package.json`)).status).toBe(404);
    expect((await ask(url, { method: 'POST' })).status).toBe(405);
    expect(await ask(url, { method: 'HEAD' })).toMatchObject({ status: 200, text: '' });
  });
  it('says so when the port is taken, and gives it back when closed', async () => {
    const board = await serve('x');
    const port = Number(new URL(board.url).port);
    await expect(serve('y', port)).rejects.toThrow(`port ${String(port)} is taken`);
    await open.pop()!.close();
    expect((await ask((await serve('z', port)).url)).text).toContain('<title>z</title>');
  });
  it('closes although a browser holds a connection on which it has asked for half a page', async () => {
    const board = await serve('x');
    const socket = connect(Number(new URL(board.url).port), '127.0.0.1');
    // The answer to the first question shows that the half one behind it has arrived too.
    socket.write('GET / HTTP/1.1\r\nHost: localhost\r\n\r\nGET / HTTP/1.1\r\n');
    await new Promise((answered) => socket.once('data', answered));
    const ended = new Promise((end) => socket.on('error', end).on('close', end));
    await open.pop()!.close();
    await ended;
  });
  it('may be closed twice', async () => {
    const board = await serve('x');
    await board.close();
    await board.close();
  });
  it('refuses a page that would mislead before it opens a port', async () => expect(serveDashboard({ versions: [] })).rejects.toThrow('at least one version'));
});
