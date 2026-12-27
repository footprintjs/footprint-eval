/** Opens a file with TypeScript's own reader. A file it cannot read is an error, because what it holds would go missing without a word. */
import ts from 'typescript';

/** `name` says how to read it: the same line can mean something else in a `.ts` and in a `.tsx` file. */
export function sourceOf(name: string, code: string): ts.SourceFile {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true);
  const { diagnostics = [] } = ts.transpileModule(code, { fileName: name, reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.Latest, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } });
  if (diagnostics.length > 0) throw new Error(`${name} cannot be read: ${ts.flattenDiagnosticMessageText(diagnostics[0]!.messageText, ' ')}`);
  return file;
}
