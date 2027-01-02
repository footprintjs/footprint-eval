import { otherSetUp } from '../mixUp/index.js';
import { readRecording, recordingsIn, type Recording, type SavedRun } from '../recording/index.js';
import { isAbout } from './about.js';
import { askAgent } from './ask.js';
import { isThere, writeJson } from './disk.js';
import { InvalidRunError } from './error.js';
import { asidePathOf, pathOf } from './names.js';
import type { AgentToAsk, Kept, RunSettings, Wanted } from './types.js';
import { nameOf, whatItSays } from './words.js';

/** A run that was made and saved. */
export interface Made extends Kept {
  readonly hasFailed: boolean;
  readonly error?: unknown;
  /** Why it makes no sense to make another one after this. */
  readonly stop?: InvalidRunError;
}

/** A run that says how its version is built, and where it is saved. */
export interface Built extends Pick<Kept, 'version' | 'file'> {
  readonly path: string;
}

/** So many runs of one version in a row without a word from any model are no accident. */
const tooMany = 3;
const runsIn = (kept: readonly Built[], version: string): readonly SavedRun[] => kept.flatMap((one) => { const run = one.version === version ? readRecording(one.file) : 'another version'; return typeof run === 'string' ? [] : [run]; });
const hasModelAnswered = (file: unknown): boolean => recordingsIn(file).some((one) => (one as { readonly recording?: Recording }).recording?.events.some(({ type }) => type === 'agentfootprint.stream.llm_end') === true);

/** Did this run fail before any model answered? Your own steps without a model fail for another reason than a wrong key. */
function isSilent(file: unknown): boolean {
  const run = readRecording(file);
  return typeof run !== 'string' && run.failed && run.flowchart?.models?.length !== 0 && !hasModelAnswered(file);
}

/** Makes one run after the other, and saves each before the next begins. It throws when it makes no sense to go on. `known`: every run of these versions that is there already, whatever it was asked. */
export function makerFor({ versions, savedIn }: Pick<RunSettings, 'versions' | 'savedIn'>, known: readonly Built[]): (wanted: Wanted) => Promise<Made> {
  const seen = new WeakSet<object>();
  const begun = new Set<string>();
  const inARow = new Map<string, number>();
  const mine: Built[] = [];

  async function build({ version, asks }: Wanted): Promise<AgentToAsk> {
    const agent = await Promise.resolve().then(versions[version]).catch((error: unknown) => { throw new InvalidRunError(`${version} could not build its agent: ${whatItSays(error)}`, { cause: error }); });
    if (typeof (agent as Partial<AgentToAsk> | null)?.run !== 'function') throw new InvalidRunError(`${version} gives back no agent or flowchart of AgentFootprint, as Agent.create(…).build() or workflow(…) makes it`);
    if (seen.has(agent)) throw new InvalidRunError(`${version} gave back an agent that was asked already, and it remembers that. Build a new one each time: () => buildAgent(rule)`);
    if (asks.length > 1 && typeof agent.followUp !== 'function') throw new InvalidRunError(`${version} cannot hold a conversation, because what it builds has no followUp, and a case has an "after". A single agent has one, and a whole flowchart has none`);
    seen.add(agent);
    return agent;
  }

  /** Once for every version, at its first run: is it built like the runs that are there already? */
  function whyNot(version: string, run: SavedRun): string | undefined {
    const others = runsIn(known, version);
    const odd = others.length === 0 ? undefined : otherSetUp(others, run);
    return odd && `${version} is built otherwise than in the ${others.length === 1 ? 'run that is' : `${String(others.length)} runs that are`} there already: ${odd.field} is ${odd.here} now, and was ${odd.others}. Take another folder for it`;
  }

  return async (wanted) => {
    const [{ version }, path] = [wanted, pathOf(savedIn, wanted)];
    // Looked for again right before the money is spent.
    if (await isThere(path)) throw new InvalidRunError(`${path} is there by now, so something else writes into this folder. Start again when it is done`);
    const { file, hasFailed, error } = await askAgent(await build(wanted), wanted.asks);
    if (file === undefined) throw new InvalidRunError(`${nameOf(wanted)}: nothing could be saved${hasFailed ? `: ${whatItSays(error)}` : ''}`, { cause: error });
    // Neither is saved, not even apart: it may hold what the agent was to hide.
    const run = readRecording(file);
    if (typeof run === 'string') throw new InvalidRunError(`The runs of ${version} cannot be judged: ${run}. So this one was not saved`);
    if (!isAbout(wanted, run)) throw new InvalidRunError(`${nameOf(wanted)} cannot be judged, because its file does not say what was asked. So it was not saved. An agent that hides its conversation with \`redact\` cannot be asked here`);
    if (!begun.has(version)) {
      const why = whyNot(version, run);
      if (why !== undefined) {
        const aside = asidePathOf(savedIn, wanted, Date.now());
        await writeJson(aside, file);
        throw new InvalidRunError(`${why}. The new run is kept in ${aside}`);
      }
      begun.add(version);
    }
    await writeJson(path, file);
    mine.push({ version, file, path });
    const silent = isSilent(file) ? (inARow.get(version) ?? 0) + 1 : 0;
    inARow.set(version, silent);
    // All that failed like this, of the other versions and from earlier starts too. Otherwise they would count as wrong for good.
    const stop = silent < tooMany ? undefined : new InvalidRunError(`${String(tooMany)} runs of ${version} in a row failed before any model answered: ${whatItSays(error)}. That looks like a key, a connection or the name of a model, and not like your agent. Every run of these versions that failed like this is saved. To make them again, delete ${[...known, ...mine].filter((one) => isSilent(one.file)).map((one) => one.path).join(', ')}`, { cause: error });
    return { ...wanted, file, hasFailed, ...(hasFailed && { error }), ...(stop && { stop }) };
  };
}
