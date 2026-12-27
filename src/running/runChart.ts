import { FlowChartExecutor, type RunnableFlowChart } from 'footprintjs';

/** Runs one chart and hands back its final state, and a way to read its story one part at a time. */
export async function runChart<State>(chart: RunnableFlowChart<any, any>) {
  const executor = new FlowChartExecutor(chart);
  executor.enableNarrative();
  await executor.run();
  const entries = executor.getNarrativeEntries();
  return {
    state: executor.getSnapshot().sharedState as unknown as State,
    /** Sentences of every step whose place in the chart starts with `at`. */
    tell: (at: string): readonly string[] => entries.filter(({ runtimeStageId }) => runtimeStageId?.startsWith(at)).map(({ text }) => text.replaceAll(at, '')),
  };
}
