import { FlowChartExecutor, type NarrativeFormatter, type RunnableFlowChart } from 'footprintjs';

/** The story calls every step by its name, the one its drawing has too. Left alone, footprintjs would say the description instead, and that belongs in the README. */
const renderer: NarrativeFormatter = {
  renderStage: ({ stageNumber, isFirst, stageName }) => `Stage ${String(stageNumber)}: ${isFirst ? 'The process began with' : 'Next, it moved on to'} ${stageName}.`,
  renderSubflow: ({ name, direction }) => (direction === 'exit' ? `Exiting the ${name} subflow.` : `Entering the ${name} subflow.`),
};

/** Runs one chart and hands back its final state, and a way to read its story one part at a time. */
export async function runChart<State>(chart: RunnableFlowChart<any, any>) {
  const executor = new FlowChartExecutor(chart);
  executor.enableNarrative({ renderer });
  await executor.run();
  const entries = executor.getNarrativeEntries();
  return {
    state: executor.getSnapshot().sharedState as unknown as State,
    /** Sentences of every step whose place in the chart starts with `at`. */
    tell: (at: string): readonly string[] => entries.filter(({ runtimeStageId }) => runtimeStageId?.startsWith(at)).map(({ text }) => text.replaceAll(at, '')),
  };
}
