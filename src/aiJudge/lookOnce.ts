import { runChart } from '../running/index.js';
import type { Opinion, Tell } from '../strategy/index.js';
import type { Desk, Ticket } from './desk.js';
import { keepFailure } from './failure.js';
import { lookChart, type Found, type Said } from './lookChart.js';
import { oneCallOn } from '../money/index.js';
import { nameOf } from './shelf.js';
import type { Turn } from './turns.js';

/** Puts one look together: runs its flowchart, tells its story, and lets go of everything it held on to, however it ends. */
export async function lookOnce(desk: Desk, ticket: Ticket, tell: Tell = () => undefined): Promise<Opinion> {
  const { settings, purse, shelf, turns, count } = desk;
  const [money, { orStop, rethrow }] = [oneCallOn(purse), keepFailure()];
  let turn: Turn | undefined;
  const findSaved = async (): Promise<Found> => {
    const name = nameOf(ticket.asked);
    const ahead = turns.ahead(name);
    const opinion = ahead === undefined ? shelf.find(ticket.asked) : await ahead;
    // Whoever is first takes the turn at once, before any other look can come in between. Otherwise both would pay.
    if (ahead === undefined && opinion === undefined) turn = turns.begin(name);
    if (opinion !== undefined) count.alreadyKnown++;
    return { opinion, sameNotSent: ahead !== undefined && opinion === undefined };
  };
  const askChart = async () => (await import('./asking.js')).asking(desk, ticket, money, orStop);

  let opinion: Opinion | undefined;
  try {
    const { state: { verdict, why }, tell: story } = await runChart<Said>(lookChart({ comparable: ticket.comparable, ...(ticket.whyNot !== undefined && { whyNot: ticket.whyNot }), findSaved, askChart, orStop }));
    for (const line of story('')) tell(line);
    rethrow();
    if (verdict !== undefined && why !== undefined) opinion = { verdict, why };
    turn?.end(opinion);
  } catch (error) {
    turn?.fail(error);
    throw error;
  } finally {
    money.close();
  }
  if (opinion !== undefined) return opinion;
  count.notAsked++;
  // An error and no opinion, so that the report says it, and nobody takes it for something the model said.
  throw new Error(`not asked, because this call could have passed the limit of ${String(settings.limit)} dollars`);
}
