/** Outcomes a tool may report about itself that still count as "it worked". An unknown word does not. */
const worked: readonly unknown[] = [undefined, 'success', 'partial', 'absent'];

/** What AgentFootprint writes down about one call of a tool. */
export interface ToolEvent {
  readonly toolCallId?: unknown;
  readonly toolName?: unknown;
  readonly error?: unknown;
  readonly status?: unknown;
  readonly entered?: unknown;
  readonly notExecuted?: unknown;
  readonly notDispatched?: unknown;
  readonly args?: unknown;
  readonly callOccurrenceKey?: unknown;
  readonly changedArgKeys?: unknown;
  readonly result?: unknown;
  readonly modelResult?: unknown;
}

/** A tool that was refused, never started, threw, or reported a failure did not work, whatever text it left behind. */
export const didWork = ({ error, status, entered, notExecuted, notDispatched }: ToolEvent): boolean =>
  error !== true && entered !== false && notExecuted !== true && notDispatched === undefined && worked.includes(status);
