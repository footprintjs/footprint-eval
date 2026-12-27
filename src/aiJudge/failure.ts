import type { TypedScope } from 'footprintjs';

type Step<State extends object> = (scope: TypedScope<State>) => void | Promise<void>;
/** Makes a step that may fail. Then the flowchart stops there, instead of breaking and printing a page of text for every lost connection. */
export type OrStop = <State extends object>(step: Step<State>) => (scope: TypedScope<State>) => Promise<void>;

export interface Failure {
  readonly orStop: OrStop;
  /** Throws what a step threw, if one did. */
  readonly rethrow: () => void;
}

/** Keeps the error of a step for whoever asked. */
export function keepFailure(): Failure {
  let failed: { readonly error: unknown } | undefined;
  return {
    orStop: (step) => async (scope) => {
      try {
        await step(scope);
      } catch (error) {
        failed = { error };
        scope.$break('this step failed');
      }
    },
    rethrow: () => {
      if (failed !== undefined) throw failed.error;
    },
  };
}
