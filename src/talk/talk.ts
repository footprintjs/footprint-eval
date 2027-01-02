import type { Person, Talk, TalkingAgent } from './types.js';

/** A talk was set up wrong. The message says what is missing. */
export class InvalidTalkError extends Error {
  override readonly name = 'InvalidTalkError';
}

const has = (thing: unknown, ...names: readonly string[]): boolean => typeof thing === 'object' && thing !== null && names.every((name) => typeof (thing as Readonly<Record<string, unknown>>)[name] === 'function');

/**
 * Lets a person talk to your agent, turn by turn, and saves every turn as a run. It judges nothing: hand `runs` to `casesFrom` and `evaluate`.
 * An agent holds one talk at a time. For several at once, build one for each.
 */
export async function talk({ agent, person, atMost = 10, ...rest }: { readonly agent: TalkingAgent; readonly person: Person; /** Turns, 10 unless you say otherwise. Then it is over, whoever still wants to talk. */ readonly atMost?: number }): Promise<Talk> {
  if (Object.keys(rest).length > 0) throw new InvalidTalkError(`"${Object.keys(rest).join('", "')}" means nothing here. There is: agent, person, atMost`);
  if (!has(agent, 'run', 'followUp')) throw new InvalidTalkError('agent is an agent of AgentFootprint, as Agent.create(…).build() gives it');
  if (!has(person, 'next')) throw new InvalidTalkError('person is who talks to the agent, such as script([...])');
  if (!Number.isInteger(atMost) || atMost < 1 || atMost > 100) throw new InvalidTalkError('atMost is a whole number of turns, from 1 to 100');
  // Loaded only now, so that opening this door loads nothing big.
  const [{ talkChart }, { runChart }, { recorded }] = await Promise.all([import('./chart.js'), import('../running/index.js'), import('../oneTurn/index.js')]);
  const runs: unknown[] = [];
  let isFirst = true;
  // Without a name, the files of an agent that shortens its conversations could not be put together, and its memory would not find the turns before.
  const identity = { conversationId: `talk-${crypto.randomUUID()}` };
  const answerTo = async (question: string) => {
    const turn = await recorded(agent, () => (isFirst ? agent.run({ message: question, identity }) : agent.followUp(question)));
    isFirst = false;
    if (turn.file !== undefined) runs.push(turn.file);
    return 'answer' in turn ? { answer: turn.answer } : { whyNot: turn.whyNot };
  };
  const { state: { said, ended, why }, tell } = await runChart<Pick<Talk, 'said' | 'ended' | 'why'>>(talkChart({ atMost, next: async (so) => person.next(so), answerTo }));
  return { runs, said, ended, ...(why !== undefined && { why }), steps: tell('') };
}
