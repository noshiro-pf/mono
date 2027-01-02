import * as tsm from 'ts-morph';

/**
 * Replaces `node` with `newNodeText` as it is given, with the line breaks of the
 * file and without the indentation `node.replaceWithText(newNodeText)` adds to
 * every line after the first.
 *
 * That indentation is a formatter's to write. Added to a text that carries the
 * file's own, it also moves the same lines further in on every run of a
 * transformer that puts a node back as it was. And it costs a lookup that
 * reparses the whole file in the language service, on top of the reparse every
 * replacement makes anyway, which is quadratic in the size of the file.
 *
 * The plain writer is passed as `replaceWithText`'s second argument, which its
 * declaration leaves out and ts-morph passes itself when it sets an expression.
 * Were it ever dropped, the method would look the indentation up and add it.
 */
export const replaceNodeWithText = (
  node: tsm.Node,
  newNodeText: string,
): tsm.Node =>
  (node.replaceWithText as ReplaceWithTextWithWriter).call(
    node,
    newNodeText,
    // A writer makes every line break its own kind: here, the file's. In a file of
    // both kinds either will do, as a formatter settles on one.
    new tsm.CodeBlockWriter({
      newLine: node.getSourceFile().getFullText().includes('\r\n')
        ? '\r\n'
        : '\n',
    }),
  );

type ReplaceWithTextWithWriter = (
  this: tsm.Node,
  textOrWriterFunction: string,
  writer: tsm.CodeBlockWriter,
) => tsm.Node;
