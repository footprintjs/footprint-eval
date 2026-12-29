import { admitColumn } from '../criteria/index.js';
import { earlierCalls } from '../recording/index.js';
import { telling } from '../strategy/index.js';
import { admitSettings, InvalidJudgeError } from './admit.js';
import type { Desk } from './desk.js';
import { fromTools, type Returnings } from './fromTools.js';
import { purseWith } from '../money/index.js';
import { shelfIn } from './shelf.js';
import { takeTurns } from './turns.js';
import type { AiJudge, JudgeSettings } from './types.js';
import { instructionsOf, messageOf } from './words.js';

/**
 * An AI that judges answers, for the `strategies` of `evaluate` and `compareVersions`. It calls the model you give it, with your key and at your cost.
 * It asks one thing per call, never sends a call that could pass the limit, and keeps every verdict.
 */
export function aiJudge(given: JudgeSettings): AiJudge {
  const settings = admitSettings(given);
  const desk: Desk = { settings, purse: purseWith(settings.limit), shelf: shelfIn(settings.savedIn), turns: takeTurns(), count: { calls: 0, alreadyKnown: 0, notAsked: 0 } };

  const judge = (about: Parameters<AiJudge>[0]): ReturnType<AiJudge> => {
    const column = admitColumn(about, InvalidJudgeError);
    return {
      name: column.name,
      judge: telling(async (look, tell) => {
        const { question, before, answer, expect } = look;
        // The recording is only opened for a column that needs it.
        const { returned, whyNot }: Partial<Returnings> = column.seesTools ? fromTools(look.recording.events, before === undefined ? [] : (earlierCalls(look.recording) ?? 'not known')) : {};
        // The flowcharts are loaded with the first look, so making a judge costs no time.
        const { lookOnce } = await import('./lookOnce.js');
        const ticket = {
          asked: { provider: settings.provider.name, model: settings.model, instructions: instructionsOf(column, before !== undefined), message: messageOf(look, column.seesExpected, returned) },
          about: { column: column.name, question, answer },
          ...(whyNot !== undefined && { whyNot }),
          comparable: whyNot === undefined && (!column.seesExpected || Boolean(expect.says?.length) || Boolean(expect.neverSays?.length)),
        };
        return lookOnce(desk, ticket, tell);
      }),
    };
  };
  return Object.assign(judge, { spent: () => ({ dollars: desk.purse.spent(), ...desk.count }) });
}
