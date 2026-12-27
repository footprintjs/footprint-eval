/** Reads what a file offers and the comment above each thing, so that a README can repeat it and nobody writes it twice. */
import ts from 'typescript';

import { sourceOf } from './source.js';

export interface Offer {
  readonly name: string;
  /** The comment right above it. Empty when there is none. */
  readonly says: string;
  readonly isType: boolean;
}

const nameOf = (statement: ts.Statement): readonly string[] =>
  ts.isVariableStatement(statement) ? statement.declarationList.declarations.map(({ name }) => name.getText()) : ts.isDeclarationStatement(statement) && statement.name !== undefined ? [statement.name.getText()] : [];
const is = (statement: ts.Statement, word: ts.SyntaxKind): boolean => ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some(({ kind }) => kind === word) === true;
/** The nearest one counts. A comment above that belongs to the whole file. */
const commentOf = (statement: ts.Statement): string => ts.getTextOfJSDocComment(ts.getJSDocCommentsAndTags(statement).filter(ts.isJSDoc).at(-1)?.comment) ?? '';

/** Everything a file declares and exports, in its order. */
export const offersIn = (name: string, code: string): readonly Offer[] =>
  sourceOf(name, code)
    .statements.filter((one) => {
      if (ts.isExportAssignment(one) || is(one, ts.SyntaxKind.DefaultKeyword)) throw new Error(`${name}: an export needs a name of its own, and not "default"`);
      return is(one, ts.SyntaxKind.ExportKeyword);
    })
    .flatMap((one) => nameOf(one).map((own) => ({ name: own, says: commentOf(one), isType: ts.isInterfaceDeclaration(one) || ts.isTypeAliasDeclaration(one) })));

/** What a file passes on, and from which other file. Only a door should. */
export const passedOn = (name: string, code: string): readonly { readonly name: string; readonly from: string }[] =>
  sourceOf(name, code).statements.flatMap((one) => {
    if (!ts.isExportDeclaration(one)) return [];
    const { exportClause: names, moduleSpecifier: from } = one;
    if (names === undefined || !ts.isNamedExports(names) || from === undefined || !ts.isStringLiteral(from) || names.elements.some(({ propertyName }) => propertyName !== undefined))
      throw new Error(`${name}: say where it is declared what a file exports, and by name what a door passes on: ${one.getText()}`);
    return names.elements.map((element) => ({ name: element.name.text, from: from.text }));
  });

/** The comment a file starts with, as text. Empty lines in it part paragraphs. */
export const commentOn = (code: string): string =>
  (/^\/\*\*([^]*?)\*\//.exec(code)?.[1] ?? '').split('\n').map((line) => line.replace(/^\s*\*?\s?/, '').trimEnd()).join('\n').trim();

/** The first sentence, for a list. */
export const firstSentence = (text: string): string => (/^[^]*?[.?!](?=\s|$)/.exec(text)?.[0] ?? text).replaceAll('\n', ' ');
