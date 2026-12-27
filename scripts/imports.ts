/** Reads what a file imports, with TypeScript's own reader, so no way of writing an import gets past it. */
import ts from 'typescript';

import { sourceOf } from './source.js';

export interface Import {
  readonly from: string;
  /** Only types, which are gone when the program runs. */
  readonly typesOnly: boolean;
  /** Loaded when a step gets there, not together with the file. */
  readonly later: boolean;
}

/** Every import of a file, in its order. */
export function importsIn(name: string, code: string): readonly Import[] {
  const found: Import[] = [];
  const add = (from: ts.Node | undefined, typesOnly: boolean, later: boolean): void => void found.push({ from: from !== undefined && ts.isStringLiteralLike(from) ? from.text : 'a name that is worked out', typesOnly, later });
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) add(node.moduleSpecifier, node.importClause?.isTypeOnly ?? false, false);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier !== undefined) add(node.moduleSpecifier, node.isTypeOnly, false);
    else if (ts.isImportTypeNode(node)) add(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined, true, false);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0], false, true);
    ts.forEachChild(node, visit);
  };
  visit(sourceOf(name, code));
  return found;
}
