/** Steps of a run, written by hand. */
import type { Step } from '../../src/difference/index.js';

export const step = (type: string, payload: object = {}): Step => ({ type: `agentfootprint.${type}`, payload });
/** A step of one tool, the way AgentFootprint writes it: the end gives only the id of the call. */
export const call = (id: string, toolName: string, result: unknown): Step[] => [step('stream.tool_start', { toolCallId: id, toolName, args: {} }), step('stream.tool_end', { toolCallId: id, result })];
/** One run: an id and wording that change every time, a tool result, and an answer. */
export const run = (id: number, rows: number[], more: Step[] = []): Step[] => [
  step('start', { callId: `c${String(id)}`, tookMs: 5 }),
  step('tool_end', { result: { rows: rows.map((heat) => ({ heat })) } }),
  step('end', { text: `wording ${String(id)}` }),
  ...more,
];
