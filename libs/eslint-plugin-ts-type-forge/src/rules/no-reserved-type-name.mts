import type { TSESLint } from '@typescript-eslint/utils';
import { getImportDeclarations, getImportedLocalName } from 'eslint-rule-forge';
import { RESERVED_TYPE_NAMES, TS_TYPE_FORGE_MODULE } from './constants.mjs';
import { foreignDefinitionsOf } from './reserved-type-names.mjs';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

type Options = readonly [];

type MessageIds = 'reservedTypeName' | 'reservedLocalName';

/**
 * Reports every binding of a name this plugin's fixes write
 * ({@link RESERVED_TYPE_NAMES}) to anything but the ts-type-forge export of
 * that name, and every other binding of the local name such an export is
 * imported under, which the fixes write in its place.
 *
 * A fix that writes such a name where something else binds it would make the
 * code mean that binding instead. The fixes stay out of a file that has one,
 * and this rule says why, rather than leaving the rewrite missing with no word:
 * the name is reserved for ts-type-forge's type wherever the plugin is on.
 * Value bindings count too, so that the name means one thing in the file.
 */
// No option narrows the names: the set is what the fixes write, and a project
// that keeps its own `ReadonlyRecord` and the like turns this rule off, which
// leaves the fixes withheld in the files that bind it. A file parsed as plain
// JavaScript is read too: the names are reserved in every file the plugin
// lints, so that one binding never means two things across the project.
export const noReservedTypeName: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbid binding a ts-type-forge type name that the fixes of this plugin write (`MutableRecord`, `StrictOmit`, `NonEmptyTuple`, …) to anything but that ts-type-forge export.',
    },
    schema: [],
    messages: {
      reservedTypeName:
        '`{{name}}` is reserved for the ts-type-forge type of that name, which the fixes of eslint-plugin-ts-type-forge write; give this binding another name.',
      reservedLocalName:
        '`{{name}}` is the name this file imports the ts-type-forge type `{{canonicalName}}` under, which the fixes of eslint-plugin-ts-type-forge write; give this binding another name.',
    },
  },

  create: (context) => ({
    'Program:exit': () => {
      const sourceCode = context.sourceCode;

      const imports = getImportDeclarations(
        sourceCode.ast,
        TS_TYPE_FORGE_MODULE,
      );

      // A ts-type-forge type imported under another reserved name binds that
      // name twice over; one report each.
      const mut_reported = new Set<number>();

      const report = (
        def: TSESLint.Scope.Definition,
        descriptor: Readonly<{
          messageId: MessageIds;
          data: Readonly<Record<string, string>>;
        }>,
      ): void => {
        if (mut_reported.has(def.name.range[0])) {
          return;
        }

        mut_reported.add(def.name.range[0]);

        context.report({ node: def.name, ...descriptor });
      };

      for (const canonicalName of RESERVED_TYPE_NAMES) {
        for (const def of foreignDefinitionsOf(
          sourceCode,
          canonicalName,
          canonicalName,
        )) {
          report(def, {
            messageId: 'reservedTypeName',
            data: { name: canonicalName },
          });
        }

        const localName = getImportedLocalName(imports, canonicalName);

        if (localName === undefined || localName === canonicalName) {
          continue;
        }

        for (const def of foreignDefinitionsOf(
          sourceCode,
          localName,
          canonicalName,
        )) {
          report(def, {
            messageId: 'reservedLocalName',
            data: { name: localName, canonicalName },
          });
        }
      }
    },
  }),
} as const;
