import { Arr, hasKey, isRecord, Result, unknownToString } from 'ts-data-forge';
import { getWorkspacePackages, isDirectlyExecuted } from 'ts-repo-utils';
import type { FixedLengthTuple, ReadonlyRecord } from 'ts-type-forge';
import * as ts from 'typescript';
import {
  type EslintPluginScope,
  eslintPluginScopes,
} from '../../configs/eslint-plugin-scopes.mjs';
import { listCheckoutFiles, readRepositoryFile } from '../lib/repo-files.mjs';
import { skipExpressionWrappers } from '../lib/ts-expression-wrappers.mjs';
import { projectRootPath } from '../project-root-path.mjs';

// The TypeScript AST is the compiler's objects, read only here, which no
// readonly type it takes describes.
/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/**
 * Holds the rules of the published ESLint plugins to what each plugin is for
 * (`tools/configs/eslint-plugin-scopes.mts`).
 *
 * A rule in the wrong plugin fails nothing: it lints, it is tested, and once
 * released it can only leave in a major. A rule about `firebase-functions` was
 * written into the plugin for any TypeScript project that way. Two things are
 * checked:
 *
 * - **A rule names no package its plugin is not for**, in any string or regular
 *   expression. A rule about a package has to recognize it, and nearly always
 *   does by its name. This one needs nobody to have read anything.
 * - **Each rule of a plugin that is for no package says what it is about**, one
 *   of the plugin's topics, so that adding one stops here until its author has
 *   compared it with them.
 *
 * What neither sees is a rule about a package it recognizes by something other
 * than its name, such as the name of a type, whose author gives it a topic all
 * the same. That is for the review of the line added to the table. Nor is a
 * package known that no workspace member depends on. The names are looked for as
 * words, so an unusual pattern (`/^@a\/(?:b|c)$/`) can be read wrongly.
 */
export const checkEslintPluginScopes = (): Promise<Result<number, string>> =>
  Result.safeTry(async function* () {
    const files = yield* Result.safeUnwrap(
      await listCheckoutFiles({ select: isRuleSource }),
    );

    const mut_sources = new Map<string, string>();

    for (const file of files) {
      mut_sources.set(
        file,
        yield* Result.safeUnwrap(await readRepositoryFile(file)),
      );
    }

    const problems = findScopeProblems({
      scopes: eslintPluginScopes,
      sources: Object.fromEntries(mut_sources),
      knownPackages: await listKnownPackages(),
    });

    return Arr.isNonEmpty(problems)
      ? Result.err(
          [
            `❌ ${problems.length} problem(s) with what the ESLint plugins are for:`,
            '',
            ...problems.map((problem) => `  - ${problem}`),
            '',
            'A rule about a package goes in the plugin for that package. One that fits no',
            'published plugin goes in tools/configs/eslint-plugin-mono/, not in the nearest',
            'one. tools/configs/eslint-plugin-scopes.mts says how to tell; do not widen a',
            'scope there to make a rule fit.',
          ].join('\n'),
        )
      : Result.ok(files.length);
  });

/**
 * What is wrong, one line each, given the text of every file `isRuleSource`
 * selects, by its path from the repository root.
 */
export const findScopeProblems = ({
  scopes,
  sources,
  knownPackages,
}: Readonly<{
  scopes: ReadonlyRecord<string, EslintPluginScope>;
  sources: ReadonlyRecord<string, string>;
  knownPackages: ReadonlySet<string>;
}>): readonly string[] => {
  const finder = finderOf(knownPackages);

  const directories = Arr.uniq(
    Object.keys(sources)
      .map(sourceDirectoryOf)
      .filter((directory) => directory !== undefined),
  );

  return [
    ...directories.flatMap((directory) => {
      const scope = hasKey(scopes, directory) ? scopes[directory] : undefined;

      const files = Object.entries(sources).filter(
        ([file]) => sourceDirectoryOf(file) === directory,
      );

      return scope === undefined
        ? [`${directory}: has no scope; say what the plugin is for`]
        : [
            ...topicProblems(
              directory,
              scope,
              // Where each plugin's rules are put together; its `plugin.mts`
              // and its generated types take that object whole.
              ruleNamesIn(sources[`${directory}/rules/rules.mts`] ?? ''),
            ),
            ...packageProblems(directory, scope, files, finder),
          ];
    }),
    ...Object.keys(scopes)
      .filter((directory) => !directories.includes(directory))
      .map((directory) => `${directory}: has a scope and no rules`),
  ];
};

/**
 * The `knownPackages` that `sourceText` names in a string, a template or a
 * regular expression, each with its line: a module specifier, a path, an ESLint
 * selector, or a message.
 *
 * What the module imports is what the rule is built with, not what it is about,
 * so the specifier of an `import` is not read.
 */
export const packagesNamedIn = (
  sourceText: string,
  knownPackages: ReadonlySet<string>,
): readonly Readonly<{ name: string; line: number }>[] =>
  packagesFoundIn(sourceText, finderOf(knownPackages));

/**
 * The names of the rules a plugin's `rules.mts` exports. An object spread among
 * them is named as it is written (`...otherRules`).
 */
export const ruleNamesIn = (sourceText: string): readonly string[] =>
  parse(sourceText).statements.flatMap((statement) =>
    ts.isVariableStatement(statement) &&
    statement.modifiers?.some(
      ({ kind }) => kind === ts.SyntaxKind.ExportKeyword,
    ) === true
      ? statement.declarationList.declarations.flatMap(({ initializer }) =>
          initializer === undefined
            ? []
            : propertyNamesOf(skipExpressionWrappers(initializer)),
        )
      : [],
  );

/** The package names a guard looks for, and the pattern that finds them. */
type PackageFinder = Readonly<{
  pattern: RegExp;
  /** The name of the package, by each way {@link finderOf} has it written. */
  names: ReadonlyMap<string, string>;
}>;

const SOURCE_DIRECTORIES: readonly RegExp[] = [
  /^(libs\/eslint-plugin-[^/]+\/src)\//u,
  /^(libs\/eslint-rule-forge\/src)\//u,
  // A plugin directory here with no `rules/` re-exports a plugin of its own.
  /^(libs\/eslint-config-typed\/src\/plugins\/[^/]+)\/rules\//u,
] as const;

/**
 * Words a rule writes that are the name of a package too: a list of globals,
 * this repository, Node.js or a node of the tree, a word, files' extensions.
 */
const ORDINARY_WORDS: ReadonlySet<string> = new Set<string>([
  'globals',
  'mono',
  'node',
  'profile',
  'tsx',
  'yaml',
]);

/** What may be between the two parts of a scoped name in a pattern. */
const SEPARATOR = /[()?:|[\]]*[\\/][\\/()?:|[\]]*/u;

const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;

/** The directory a scope is keyed by, of a file in one. */
const sourceDirectoryOf = (file: string): string | undefined =>
  SOURCE_DIRECTORIES.map((directory) => directory.exec(file)?.[1]).find(
    (directory) => directory !== undefined,
  );

/**
 * A module of a published plugin, or of the helpers the plugins share, its
 * tests aside: a test names packages to show that a rule leaves them alone.
 */
const isRuleSource = (file: string): boolean =>
  file.endsWith('.mts') &&
  !file.endsWith('.test.mts') &&
  sourceDirectoryOf(file) !== undefined;

/**
 * Whether it is a plugin or a configuration of ESLint (`eslint-plugin-react`,
 * `@typescript-eslint/eslint-plugin`), which a rule names to point at a rule.
 */
const isEslintPackage = (packageName: string): boolean =>
  /(?:^|\/)eslint-(?:config|plugin)/u.test(packageName);

const packageNamesOf = (
  text: string,
  { pattern, names }: PackageFinder,
): readonly string[] =>
  Arr.uniq(
    Array.from(text.matchAll(pattern), ([word]) =>
      names.get(word.replaceAll(/\\(?=[-.])/gu, '').replace(SEPARATOR, '/')),
    ).filter((name) => name !== undefined),
  );

/** Every string, template part and regular expression under `node`. */
const literalsUnder = (node: ts.Node): readonly ts.LiteralLikeNode[] => {
  if (
    ts.isImportDeclaration(node) ||
    ts.isExportDeclaration(node) ||
    ts.isImportTypeNode(node)
  ) {
    return [];
  }

  if (ts.isLiteralExpression(node) || ts.isTemplateLiteralToken(node)) {
    return [node];
  }

  const mut_children: ts.Node[] = [];

  ts.forEachChild(node, (child) => {
    mut_children.push(child);
  });

  return mut_children.flatMap(literalsUnder);
};

const parse = (sourceText: string): ts.SourceFile =>
  ts.createSourceFile('rule.mts', sourceText, ts.ScriptTarget.Latest, true);

const packagesFoundIn = (
  sourceText: string,
  finder: PackageFinder,
): readonly Readonly<{ name: string; line: number }>[] => {
  const sourceFile = parse(sourceText);

  return literalsUnder(sourceFile).flatMap((literal) => {
    const line =
      sourceFile.getLineAndCharacterOfPosition(literal.getStart(sourceFile))
        .line + 1;

    return packageNamesOf(literal.text, finder).map(
      (name) => ({ name, line }) as const,
    );
  });
};

const topicProblems = (
  directory: string,
  scope: EslintPluginScope,
  ruleNames: readonly string[],
): readonly string[] => {
  if (scope.kind === 'package') {
    return [];
  }

  const { topics, rules } = scope;

  const listed = Object.entries(topics)
    .map(([topic, covers]) => `${topic} (${covers})`)
    .join('; ');

  return [
    ...(Arr.isNonEmpty(ruleNames)
      ? []
      : [`${directory}: no rule was found in rules/rules.mts`]),
    ...ruleNames
      .filter((rule) => !hasKey(rules, rule))
      .map(
        (rule) =>
          `${directory}: \`${rule}\` has no topic. The plugin is for any project's code, and its rules are about: ${listed}. Name one of these for the rule, or put the rule elsewhere`,
      ),
    ...Object.entries(rules).flatMap(([rule, topic]) =>
      !ruleNames.includes(rule)
        ? [
            `${directory}: \`${rule}\` is listed, and the plugin has no such rule`,
          ]
        : hasKey(topics, topic)
          ? []
          : [
              `${directory}: the topic of \`${rule}\`, "${topic}", is none of: ${listed}`,
            ],
    ),
  ];
};

const packageProblems = (
  directory: string,
  scope: EslintPluginScope,
  files: readonly FixedLengthTuple<2, string>[],
  finder: PackageFinder,
): readonly string[] => {
  const allowed =
    scope.kind === 'package'
      ? scope.packages
      : Object.keys(scope.packages ?? {});

  const named = files.flatMap(([file, text]) =>
    packagesFoundIn(text, finder).map(
      ({ name, line }) => ({ file, name, line }) as const,
    ),
  );

  const isFor =
    scope.kind === 'package' && Arr.isNonEmpty(scope.packages)
      ? scope.packages.join(', ')
      : 'no package';

  return [
    ...named
      .filter(({ name }) => !allowed.includes(name))
      .map(
        ({ file, name, line }) =>
          `${file}:${line} names the package \`${name}\`, and the plugin is for ${isFor}`,
      ),
    ...allowed
      .filter((name) => named.every((found) => found.name !== name))
      .map(
        (name) => `${directory}: \`${name}\` is listed, and no rule names it`,
      ),
  ];
};

/**
 * Finds the names of `packages` as whole words of a string or a pattern,
 * whatever is around them: a path's separators in either direction, the groups
 * and escapes of a pattern (`\bname\b`, `[\\/]name[\\/]`), a member
 * (`name.member`). The types of a package are the package (`@types/a`,
 * `@types/a__b` for `@a/b`). A relative path (`./name`) is no package.
 */
const finderOf = (packages: ReadonlySet<string>): PackageFinder => {
  const names = new Map<string, string>(
    Array.from(packages)
      .filter((name) => !isEslintPackage(name) && !ORDINARY_WORDS.has(name))
      .flatMap((name) =>
        name.startsWith('@')
          ? [
              [name, name],
              [name.slice(1).replace('/', '__'), name],
            ]
          : [[name, name]],
      ),
  );

  // The longest first, so that `@a/b` is not read as `b`.
  const alternatives = Array.from(names.keys())
    .toSorted((a, b) => b.length - a.length)
    .map((name) =>
      name
        .replaceAll(/[-.]/gu, String.raw`\\?[$&]`)
        .replace('/', () => SEPARATOR.source),
    );

  return {
    // eslint-disable-next-line security/detect-non-literal-regexp -- built from the workspace's package names, escaped above.
    pattern: new RegExp(
      [
        // At the start of a word, which an escape such as `\b` may be before.
        String.raw`(?<=^|\\[a-zA-Z]|[^\w@-])`,
        // Not a relative path, a site's host, nor in a scope no known name has.
        String.raw`(?<!\.\\?\/)(?<!:\/\/(?:www\.)?)(?<!@(?!types\b)[\w.-]+${SEPARATOR.source})`,
        `(?:${alternatives.join('|')})`,
        // At its end, or cut short at a hyphen: `name-` is a family's prefix.
        // A file such as `name.config.mts` is a project's own.
        String.raw`(?!\w|\\?-\w|\\?\.config\b)`,
      ].join(''),
      'gu',
    ),
    names,
  };
};

const propertyNamesOf = (expression: ts.Expression): readonly string[] =>
  ts.isObjectLiteralExpression(expression)
    ? expression.properties.flatMap((property) => {
        if (ts.isSpreadAssignment(property)) {
          return [property.getText()];
        }

        const { name } = property;

        return [
          ts.isIdentifier(name) || ts.isStringLiteral(name)
            ? name.text
            : name.getText(),
        ];
      })
    : ([] as const);

/** Every workspace member, and every package one of them depends on. */
const listKnownPackages = async (): Promise<ReadonlySet<string>> => {
  const packages = await getWorkspacePackages(projectRootPath);

  return new Set<string>(
    packages.flatMap(({ name, packageJson }) =>
      Arr.toUnshifted(name)(
        DEPENDENCY_FIELDS.flatMap((field) => {
          const manifest: unknown = packageJson;

          const dependencies =
            isRecord(manifest) && hasKey(manifest, field)
              ? manifest[field]
              : undefined;

          // `@types/chrome` is a dependency on what `chrome` is.
          return isRecord(dependencies)
            ? Object.keys(dependencies).map((dependency) =>
                dependency.replace(/^@types\//u, ''),
              )
            : [];
        }),
      ),
    ),
  );
};

if (isDirectlyExecuted(import.meta.url)) {
  const result = await checkEslintPluginScopes().catch((error: unknown) =>
    Result.err(unknownToString(error)),
  );

  if (Result.isErr(result)) {
    console.error(result.value);

    process.exit(1);
  }

  console.info(
    `${result.value} module(s) of the published ESLint plugins' rules read; each rule is about what its plugin is for.`,
  );
}
