import { asksIt } from '../expectation/index.js';
import { otherSetUp } from '../mixUp/index.js';
import { readRecording, recordingsIn, type Recording, type SavedRun } from '../recording/index.js';
import { askAgent } from './ask.js';
import { writeJson } from './disk.js';
import { InvalidRunError } from './error.js';
import { asidePathOf, pathOf } from './names.js';
import type { AgentToAsk, Kept, RunSettings, Wanted } from './types.js';
import { nameOf, whatItSays } from './words.js';

/** A run that was made and saved. */
export interface Made extends Kept {
  readonly hasFailed: boolean;
  readonly error?: unknown;
}

/** So many runs in a row without a word from any model are no accident. */
const tooMany = 3;
const runsIn = (kept: readonly Kept[], version: string): readonly SavedRun[] => kept.flatMap((one) => { const run = one.version === version ? readRecording(one.file) : 'another version'; return typeof run === 'string' ? [] : [run]; });
const hasModelAnswered = (file: unknown): boolean => recordingsIn(file).some((one) => (one as { readonly recording?: Recording }).recording?.events.some(({ type }) => type === 'agentfootprint.stream.llm_end') === true);

/** Does the file say what was asked? An agent that hides its conversation leaves files that belong to no question, and every further run would be paid for in vain. */
function saysWhatWasAsked({ asks }: Wanted, file: unknown): boolean {
  const run = readRecording(file);
  return typeof run === 'string' || asksIt({ question: asks.at(-1)!, after: asks.slice(0, -1) }, { ...run, before: run.before ?? [] }) === 'yes';
}

/** Makes one run after the other, and saves each before the next begins. It throws when it makes no sense to go on. */
export function makerFor({ versions, savedIn }: Pick<RunSettings, 'versions' | 'savedIn'>, kept: readonly Kept[]): (wanted: Wanted) => Promise<Made> {
  const seen = new WeakSet<object>();
  const begun = new Set<string>();
  let silent: Wanted[] = [];

  async function build({ version, asks }: Wanted): Promise<AgentToAsk> {
    const agent = await Promise.resolve().then(versions[version]).catch((error: unknown) => { throw new InvalidRunError(`${version} could not build its agent: ${whatItSays(error)}`, { cause: error }); });
    if (typeof (agent as Partial<AgentToAsk> | null)?.run !== 'function') throw new InvalidRunError(`${version} gives back no agent of AgentFootprint, as Agent.create(…).build() makes it`);
    if (seen.has(agent)) throw new InvalidRunError(`${version} gave back an agent that was asked already, and it remembers that. Build a new one each time: () => buildAgent(rule)`);
    if (asks.length > 1 && typeof agent.followUp !== 'function') throw new InvalidRunError(`${version} cannot hold a conversation, because its agent has no followUp, and a case has an "after"`);
    seen.add(agent);
    return agent;
  }

  /** Once for every version, at its first run: can it be judged, and is it built like the runs that are there already? */
  function whyNot(wanted: Wanted, file: unknown): string | undefined {
    const run = readRecording(file);
    if (typeof run === 'string') return `The runs of ${wanted.version} cannot be judged: ${run}`;
    const others = runsIn(kept, wanted.version);
    const odd = others.length === 0 ? undefined : otherSetUp(others, run);
    return odd && `${wanted.version} is built otherwise than in the ${String(others.length)} runs that are there already: ${odd.field} is ${odd.here} now, and was ${odd.others}. Take another folder for it`;
  }

  return async (wanted) => {
    const { file, hasFailed, error } = await askAgent(await build(wanted), wanted.asks);
    if (file === undefined) throw new InvalidRunError(`${nameOf(wanted)}: nothing could be saved${hasFailed ? `: ${whatItSays(error)}` : ''}`, { cause: error });
    if (!saysWhatWasAsked(wanted, file)) throw new InvalidRunError(`${nameOf(wanted)} cannot be judged, because its file does not say what was asked. So it was not saved. An agent that hides its conversation with \`redact\` cannot be asked here`);
    if (!begun.has(wanted.version)) {
      const why = whyNot(wanted, file);
      const aside = asidePathOf(savedIn, wanted, Date.now());
      if (why !== undefined) await writeJson(aside, file);
      if (why !== undefined) throw new InvalidRunError(`${why}. The new run is kept in ${aside}`);
      begun.add(wanted.version);
    }
    await writeJson(pathOf(savedIn, wanted), file);
    silent = hasFailed && !hasModelAnswered(file) ? [...silent, wanted] : [];
    if (silent.length === tooMany) throw new InvalidRunError(`${String(tooMany)} runs in a row failed before any model answered: ${whatItSays(error)}. That looks like a key or a connection, and not like your agent. These runs are saved. To make them again, delete ${silent.map((one) => pathOf(savedIn, one)).join(', ')}`, { cause: error });
    return { ...wanted, file, hasFailed, ...(hasFailed && { error }) };
  };
}
