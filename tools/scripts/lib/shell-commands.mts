// cspell:ignore esac nohup xauth
import { Arr, hasKey } from 'ts-data-forge';

/**
 * The simple commands of a shell script, each as the words the shell would hand
 * it, quotes taken off: what a workflow's `run:` step or a manifest script runs.
 *
 * The guards that ask which scripts CI runs (`check-ci-commands.mts`,
 * `check-ci-job-shape.mts`) read the same scripts, and reading them line by
 * line got each of these wrong at some point: a quoted `#` or separator, an
 * apostrophe inside double quotes, a backslash continuing a line, a quoted
 * string spanning lines, a `pnpm` inside `$(…)` or backticks, a trailing
 * comment, a heredoc's body. This reads them as `bash` does, as far as a guard
 * needs: the separators (`;`, `&&`, `||`, `|`, `&`, a newline), quoting and
 * escapes, comments, line continuations, command and process substitutions
 * (whose commands are commands too), arithmetic, parameter and GitHub
 * expressions (`${{ … }}`, which Actions replaces before the shell runs),
 * redirections, heredocs and here-strings, leading assignments, and the
 * reserved words of `if`, `while` and `{ … }`. Expansion is not performed: a
 * word holds `$NAME` as written, and a substitution reads `$(…)`.
 *
 * **What it cannot read is reported, never read past**: an unterminated quote,
 * substitution or heredoc, a heredoc that would run a substitution in its body,
 * a substitution in a `case` pattern, a `case <word>` its `in` does not follow,
 * a `(` in a pattern that bash rejects, and `env -S` / `-C`, which split a
 * string into the command or run it elsewhere. A loop's head (`for x in …`,
 * `case …`) is no command; what runs inside it is.
 *
 * A problem ends the reading, so `commands` then holds only what came before
 * it: a caller that reads `commands` alone and drops `problems` misses the rest
 * without a word.
 */
export const readShellCommands = (script: string): ShellReading => {
  const { commands, assignments, problems } = readShellScript(script);

  return {
    commands,
    assignments: assignments.map(({ name, value }) => [name, value] as const),
    problems,
  };
};

/**
 * {@link readShellCommands}, with each assignment's place among the commands:
 * the index of the first command that comes after it, so that a reader can say
 * what `$f` holds where it is used (`f=./x.mts; node "$f"`).
 */
export const readShellScript = (script: string): ShellScriptReading => {
  const chars = Array.from(script.replaceAll('\r\n', '\n'));

  const { commands, assignments, problems, details } = readList(
    chars,
    0,
    undefined,
  );

  return { commands, assignments, problems, details };
};

export type ShellReading = Readonly<{
  commands: readonly (readonly string[])[];
  /**
   * What a command of assignments alone sets (`f="$DIR/x"`, `then f=x`,
   * `export F=x`), name and value as written, in order. One inside a
   * substitution or subshell sets nothing outside it and is left out, as is one
   * before a command (`FOO=1 node x`), which only that command sees.
   */
  assignments: readonly (readonly [name: string, value: string])[];
  problems: readonly string[];
}>;

export type ShellScriptReading = Readonly<{
  commands: ShellReading['commands'];
  /** {@link ShellReading.assignments}, each with where it is made. */
  assignments: readonly ShellAssignment[];
  problems: ShellReading['problems'];
  /** For each of `commands`, at the same index, how it runs. */
  details: readonly CommandDetail[];
}>;

/**
 * How a simple command runs, beyond its words: its redirections in the order
 * written, each as its operator with the descriptor before it and the target
 * after it, quotes taken off (`2>&1`, `>/dev/null`, `&>log`, `2>$errors`), and
 * `|&` for a pipe that takes its stderr too; and whether it runs inside a
 * command substitution (`$(…)` or backticks), whose output is captured.
 */
export type CommandDetail = Readonly<{
  redirections: readonly string[];
  inSubstitution: boolean;
}>;

export type ShellAssignment = Readonly<{
  name: string;
  /** As the shell holds it, quotes taken off and nothing expanded. */
  value: string;
  /** The index in `commands` of the first command after the assignment. */
  before: number;
}>;

const ENV_VALUE_OPTIONS: ReadonlySet<string> = new Set<string>([
  '-u',
  '--unset',
  '-C',
  '--chdir',
  '-S',
  '-a',
  '--argv0',
]);

/**
 * The characters before a `(` in a `case` pattern that make it open a group:
 * an extended glob's (`@(a|b)`) or an arithmetic expansion's (`$((…))`).
 */
const GROUP_OPENERS: ReadonlySet<string> = new Set<string>([
  '$',
  '@',
  '?',
  '*',
  '+',
  '!',
]);

/** The escapes of `$'…'` this decodes. */
const ANSI_C_ESCAPES: ReadonlyMap<string, string> = new Map<string, string>([
  ['a', '\u{7}'],
  ['b', '\b'],
  ['e', '\u{1B}'],
  ['E', '\u{1B}'],
  ['f', '\f'],
  ['n', '\n'],
  ['r', '\r'],
  ['t', '\t'],
  ['v', '\v'],
  ['?', '?'],
  ['\\', '\\'],
  ["'", "'"],
  ['"', '"'],
]);

const QUOTED_EXPRESSION =
  "a GitHub expression that holds a `'` inside single quotes, which this does not read";

/** An octal (`\033`) or hexadecimal (`\x1b`) escape in `$'…'`, past its `\`. */
const NUMERIC_ESCAPE = /^(?:(?<octal>[0-7]{1,3})|x(?<hex>[\da-fA-F]{1,2}))/u;

/** An option cluster of `command`'s that holds `-v` or `-V`. */
const LOOKUP = /^-[pvV]*[vV][pvV]*$/u;

/** The options of `env`'s that keep its command from being read, by letter. */
const ENV_UNREAD: ReadonlyMap<string, string> = new Map<string, string>([
  [
    'S',
    '`env -S` / `--split-string`, whose string this does not split into a command',
  ],
  [
    'C',
    '`env -C` / `--chdir`, which runs the command in a directory this does not read',
  ],
]);

/** The long names of {@link ENV_UNREAD}'s options. */
const ENV_UNREAD_LONG = [
  ['--split-string', 'S'],
  ['--chdir', 'C'],
] as const;

type ListReading = ShellScriptReading & Readonly<{ end: number }>;

/** A `$` expansion read: its text and the index after it, or a problem. */
type DollarReading = Readonly<{ text: string; end: number }> | ListReading;

type Heredoc = Readonly<{
  delimiter: string;
  /** `<<-`: leading tabs are taken off the body and the delimiter line. */
  stripTabs: boolean;
  /** A quoted delimiter leaves the body unexpanded. */
  quoted: boolean;
}>;

/** Whether a {@link DollarReading} is a problem rather than text. */
const isProblem = (reading: DollarReading): reading is ListReading =>
  hasKey(reading, 'commands');

/**
 * A wrapper's options from `from`, each value taken along, up to the first word
 * that is no option or past a `--`: the options themselves, values left out,
 * and the index after them.
 */
const readOptions = (
  words: readonly string[],
  from: number,
  isValueOption: (option: string) => boolean,
  /** `env`: a lone `-` (an empty environment) ends the options too. */
  endsAtDash: boolean,
): Readonly<{ options: readonly string[]; end: number }> => {
  const mut_options: string[] = [];

  const mut_cursor = { at: from };

  while ((words[mut_cursor.at] ?? '').startsWith('-')) {
    const word = words[mut_cursor.at] ?? '';

    if (word === '--' || (endsAtDash && word === '-')) {
      return { options: mut_options, end: mut_cursor.at + 1 };
    }

    // Any other wrapper takes a lone `-` as its first operand.
    if (word === '-') {
      return { options: mut_options, end: mut_cursor.at };
    }

    mut_options.push(word);

    mut_cursor.at += isValueOption(word) ? 2 : 1;
  }

  return { options: mut_options, end: mut_cursor.at };
};

/**
 * Whether a wrapper's option takes the next word as its value, by the options
 * in `valueOptions` that do: one of them last in a cluster of short options
 * (`env -iu NAME`), or a long one written whole with no `=`. An abbreviated
 * long one is {@link abbreviatesValueOption}'s.
 */
const takesValue = (
  option: string,
  valueOptions: ReadonlySet<string>,
): boolean => {
  if (option.startsWith('--')) {
    return valueOptions.has(option);
  }

  const letters = Array.from(option.slice(1));

  const valueAt = letters.findIndex((letter) => valueOptions.has(`-${letter}`));

  return valueAt !== -1 && valueAt === letters.length - 1;
};

/** {@link unreadEnvOption} of one option. */
const unreadEnvLetter = (option: string): string | undefined => {
  if (option.startsWith('--')) {
    const name = option.split('=', 1)[0] ?? option;

    const long = ENV_UNREAD_LONG.find(
      ([full]) => name.length >= 3 && full.startsWith(name),
    );

    return long === undefined ? undefined : ENV_UNREAD.get(long[1]);
  }

  const letters = Array.from(option.slice(1));

  // The first letter that takes a value takes the rest of the cluster (`-aS`
  // names argv0 `S`).
  const valueAt = letters.findIndex(
    (letter) => ENV_UNREAD.has(letter) || ENV_VALUE_OPTIONS.has(`-${letter}`),
  );

  return ENV_UNREAD.get(letters[valueAt] ?? '');
};

/**
 * Whether a long option abbreviates one of `valueOptions` without being it
 * (`timeout --sig KILL`). GNU getopt takes the abbreviation of an option when
 * it is unambiguous among all the wrapper's options, which this does not list,
 * so whether it takes the next word is not read.
 */
const abbreviatesValueOption = (
  option: string,
  valueOptions: ReadonlySet<string>,
): boolean =>
  option.startsWith('--') &&
  option.length >= 3 &&
  !option.includes('=') &&
  !valueOptions.has(option) &&
  Array.from(valueOptions).some(
    (name) => name.startsWith('--') && name.startsWith(option),
  );

/**
 * What keeps `env`'s options from being read, if anything: `-S` /
 * `--split-string`, which splits a string into the command and its words by
 * rules of its own, and `-C` / `--chdir`, which runs the command in another
 * directory than the step's. Each is found in a cluster (`-iS`) up to a letter
 * whose value is the rest (`-uS` takes `S` out of the environment), and as any
 * abbreviation GNU `env` takes for its long name.
 */
const unreadEnvOption = (options: readonly string[]): string | undefined =>
  options.map(unreadEnvLetter).find((unread) => unread !== undefined);

/**
 * Where the command proper starts among a command's words: past the reserved
 * words and assignments before it, and past a wrapper that runs it
 * (`env FOO=1`, `timeout 600`, `xvfb-run -a`) with the wrapper's options; with
 * what keeps it from being read, when a wrapper's options do.
 */
const scanCommand = (
  words: readonly string[],
): Readonly<{ start: number; problem: string | undefined }> => {
  const mut_cursor = { at: 0 };

  while (mut_cursor.at < words.length) {
    const word = words[mut_cursor.at] ?? '';

    if (LEADING_RESERVED.has(word) || ASSIGNMENT.test(word)) {
      mut_cursor.at += 1;

      continue;
    }

    const valueOptions = WRAPPERS.get(word);

    if (valueOptions === undefined) {
      return { start: mut_cursor.at, problem: undefined };
    }

    const { options, end } = readOptions(
      words,
      mut_cursor.at + 1,
      (option) => takesValue(option, valueOptions),
      word === 'env',
    );

    // `command -v` / `-V`, alone or among its options (`-pv`), look a name up
    // and run nothing.
    if (word === 'command' && options.some((option) => LOOKUP.test(option))) {
      return { start: words.length, problem: undefined };
    }

    const unread = word === 'env' ? unreadEnvOption(options) : undefined;

    if (unread !== undefined) {
      return { start: words.length, problem: unread };
    }

    const abbreviated = options.find((option) =>
      abbreviatesValueOption(option, valueOptions),
    );

    if (abbreviated !== undefined) {
      return {
        start: words.length,
        problem: `\`${word} ${abbreviated}\`, an abbreviated option whose value this does not read; write the option whole`,
      };
    }

    // `timeout` takes its duration before the command.
    mut_cursor.at = end + (word === 'timeout' ? 1 : 0);
  }

  return { start: mut_cursor.at, problem: undefined };
};

const commandStart = (words: readonly string[]): number =>
  scanCommand(words).start;

/**
 * A command's words less what is not the command: the assignments and reserved
 * words before it (`if ! FOO=1 pnpm run x`), and nothing at all for a loop's
 * head or a reserved word alone (`fi`, `done`).
 */
const commandWords = (
  words: readonly string[],
): readonly string[] | undefined => {
  const command = words.slice(commandStart(words));

  if (Arr.isEmpty(command)) {
    return undefined;
  }

  return LOOP_HEADS.has(command[0] ?? '') ||
    command.every((word) => CLOSING_RESERVED.has(word))
    ? undefined
    : command;
};

/**
 * The variables a command sets when it is assignments alone, after any reserved
 * word (`then f=x`), or through a declaration builtin (`export F=x`); nothing
 * for any other command.
 */
const assignmentsOf = (
  words: readonly string[],
  before: number,
): readonly ShellAssignment[] => {
  const afterReserved = words.slice(
    Math.max(
      0,
      words.findIndex((word) => !LEADING_RESERVED.has(word)),
    ),
  );

  // A declaration builtin's other words (`export NAME`, `-x`) set no value.
  const assigned = DECLARATION_BUILTINS.has(afterReserved[0] ?? '')
    ? Arr.tail(afterReserved).filter((word) => ASSIGNMENT.test(word))
    : afterReserved.every((word) => ASSIGNMENT.test(word))
      ? afterReserved
      : ([] as const);

  return assigned.map((word): ShellAssignment => {
    const at = word.indexOf('=');

    return { name: word.slice(0, at), value: word.slice(at + 1), before };
  });
};

const lineOf = (chars: readonly string[], at: number): number =>
  chars.slice(0, at).filter((character) => character === '\n').length + 1;

const indicesFrom = function* (
  chars: readonly string[],
  from: number,
): Generator<number> {
  const mut_cursor = { at: from };

  while (mut_cursor.at < chars.length) {
    yield mut_cursor.at;

    mut_cursor.at += 1;
  }
};

const indexOfFrom = (
  chars: readonly string[],
  target: string,
  from: number,
): number => {
  for (const index of indicesFrom(chars, from)) {
    if (chars[index] === target) {
      return index;
    }
  }

  return -1;
};

/**
 * The index of the `close` that balances the text from `from` on, each `open`
 * in it counted against one.
 */
const balancedClose = (
  chars: readonly string[],
  from: number,
  open: string,
  close: string,
): number | undefined => {
  const mut_state = { depth: 0 };

  for (const index of indicesFrom(chars, from)) {
    const character = chars[index];

    if (character === close && mut_state.depth === 0) {
      return index;
    }

    mut_state.depth += character === open ? 1 : character === close ? -1 : 0;
  }

  return undefined;
};

/** The index after the `))` closing an arithmetic expansion. */
const arithmeticEnd = (
  chars: readonly string[],
  from: number,
): number | undefined => {
  const close = balancedClose(chars, from, '(', ')');

  return close !== undefined && chars[close + 1] === ')'
    ? close + 2
    : undefined;
};

/**
 * The `$'…'` escape past the `\` at `from`: its text and length; or a problem,
 * for one other than {@link ANSI_C_ESCAPES}' and an octal or hexadecimal one
 * ({@link NUMERIC_ESCAPE}) of a character from 1 to 127. Bash decodes those to
 * bytes and cuts the string at a NUL, which this does not follow; nor does it
 * decode `\u0041` or `\cA`.
 */
const decodeEscape = (
  chars: readonly string[],
  from: number,
): Readonly<{ text: string; length: number }> | string => {
  if (from >= chars.length) {
    return "an unterminated `$'`";
  }

  const numeric = NUMERIC_ESCAPE.exec(chars.slice(from, from + 3).join(''));

  if (numeric !== null) {
    const { octal, hex } = numeric.groups ?? {};

    const code =
      hex === undefined
        ? Number.parseInt(octal ?? '0', 8)
        : Number.parseInt(hex, 16);

    return 1 <= code && code <= 127
      ? { text: String.fromCodePoint(code), length: numeric[0].length }
      : "an escape in `$'…'` of a NUL or a non-ASCII byte, which this does not decode";
  }

  const decoded = ANSI_C_ESCAPES.get(chars[from] ?? '');

  return decoded === undefined
    ? "an escape in `$'…'` this does not decode"
    : { text: decoded, length: 1 };
};

/** A GitHub expression's `${{` at `at`. */
const isExpressionAt = (chars: readonly string[], at: number): boolean =>
  chars[at] === '$' && chars[at + 1] === '{' && chars[at + 2] === '{';

/** The index after the `}}` closing a GitHub expression. */
const expressionEnd = (
  chars: readonly string[],
  from: number,
): number | undefined => {
  for (const index of indicesFrom(chars, from)) {
    if (chars[index] === '}' && chars[index + 1] === '}') {
      return index + 2;
    }
  }

  return undefined;
};

/**
 * Why the GitHub expression whose `${{` is at `at`, inside single quotes, is
 * not read; `undefined` when it is read, or when no expression starts there.
 * Actions replaces it before the shell runs, so a `'` in it does not close the
 * quotes, though the shell's reading says it does; and in a package's script,
 * where `${{` means nothing, it does. This tells neither apart, so the reader
 * stops there ({@link QUOTED_EXPRESSION}).
 */
const quotedExpressionProblem = (
  chars: readonly string[],
  at: number,
): string | undefined => {
  if (!isExpressionAt(chars, at)) {
    return undefined;
  }

  const end = expressionEnd(chars, at + 3);

  return end === undefined
    ? 'an unterminated `${{`'
    : chars.slice(at, end).includes("'")
      ? QUOTED_EXPRESSION
      : undefined;
};

/**
 * An ANSI-C quoted string from after its `$'`: its text and the index after its
 * closing `'`; or a problem, for one that never closes or holds an escape
 * {@link decodeEscape} does not decode, or a GitHub expression that holds a `'`
 * ({@link QUOTED_EXPRESSION}).
 */
const ansiCQuoted = (
  chars: readonly string[],
  from: number,
): Readonly<{ text: string; end: number }> | string => {
  const mut_text: string[] = [];

  const mut_cursor = { at: from };

  while (mut_cursor.at < chars.length) {
    const character = chars[mut_cursor.at] ?? '';

    if (character === "'") {
      return { text: mut_text.join(''), end: mut_cursor.at + 1 };
    }

    const expressionProblem = quotedExpressionProblem(chars, mut_cursor.at);

    if (expressionProblem !== undefined) {
      return expressionProblem;
    }

    if (character === '\\') {
      const decoded = decodeEscape(chars, mut_cursor.at + 1);

      if (typeof decoded === 'string') {
        return decoded;
      }

      mut_text.push(decoded.text);

      mut_cursor.at += 1 + decoded.length;

      continue;
    }

    mut_text.push(character);

    mut_cursor.at += 1;
  }

  return "an unterminated `$'`";
};

/** The index after the `}` closing a parameter expansion. */
const braceEnd = (
  chars: readonly string[],
  from: number,
): number | undefined => {
  const close = balancedClose(chars, from, '{', '}');

  return close === undefined ? undefined : close + 1;
};

/**
 * The index of the `)` that ends a `case` clause's patterns: outside quotes (a
 * backslash escapes inside double quotes too), not escaped, and not closing an
 * extended-glob group or arithmetic of the pattern's own (`@(a|b)`,
 * `$((1 + 1))`); or a problem. A substitution there runs a command this does
 * not read out of the pattern, so it is a problem.
 *
 * Any other unquoted `(` is one bash rejects, in a bracket expression too
 * (`[(]`): its parser takes `(` and `)` there as tokens, as it does `)` in
 * `[)]`, which ends the pattern as it does here.
 */
const patternsEnd = (
  chars: readonly string[],
  from: number,
): number | string => {
  const mut_state = {
    quote: '',
    depth: 0,
    escaped: false,
    skipTo: -1,
    /** The character before is an unescaped, unquoted {@link GROUP_OPENERS}. */
    afterOpener: false,
  };

  for (const index of indicesFrom(chars, from)) {
    if (index < mut_state.skipTo) {
      continue;
    }

    const afterOpener = mut_state.afterOpener;

    mut_state.afterOpener = false;

    if (mut_state.escaped) {
      mut_state.escaped = false;

      continue;
    }

    const character = chars[index] ?? '';

    // Actions replaces a GitHub expression before the shell reads the line.
    if (isExpressionAt(chars, index)) {
      const end = expressionEnd(chars, index + 3);

      if (end === undefined) {
        return 'an unterminated `${{` in a `case` pattern';
      }

      const expressionProblem =
        mut_state.quote === "'"
          ? quotedExpressionProblem(chars, index)
          : undefined;

      if (expressionProblem !== undefined) {
        return `in a \`case\` pattern, ${expressionProblem}`;
      }

      mut_state.skipTo = end;

      continue;
    }

    // `$$` is one token, so a `'` after it is no `$'`; a GitHub expression
    // after a `$` is still one.
    if (
      character === '$' &&
      mut_state.quote !== "'" &&
      chars[index + 1] === '$' &&
      !isExpressionAt(chars, index + 1)
    ) {
      mut_state.skipTo = index + 2;

      continue;
    }

    // A parameter expansion is one part of the word, a `(` or `)` in it too.
    if (
      character === '$' &&
      mut_state.quote !== "'" &&
      chars[index + 1] === '{'
    ) {
      const end = braceEnd(chars, index + 2);

      if (end === undefined) {
        return 'an unterminated `${` in a `case` pattern';
      }

      if (RUNS_SUBSTITUTION.test(chars.slice(index, end).join(''))) {
        return 'a substitution in a `case` pattern, which this does not read';
      }

      mut_state.skipTo = end;

      continue;
    }

    if (
      character === '$' &&
      mut_state.quote === '' &&
      chars[index + 1] === "'"
    ) {
      const quoted = ansiCQuoted(chars, index + 2);

      if (typeof quoted === 'string') {
        return `in a \`case\` pattern, ${quoted}`;
      }

      mut_state.skipTo = quoted.end;

      continue;
    }

    // A command a pattern runs is not read out of it.
    if (
      mut_state.quote !== "'" &&
      (character === '`' ||
        (character === '$' &&
          chars[index + 1] === '(' &&
          chars[index + 2] !== '('))
    ) {
      return 'a substitution in a `case` pattern, which this does not read';
    }

    if (mut_state.quote !== '') {
      mut_state.escaped = mut_state.quote === '"' && character === '\\';

      mut_state.quote = character === mut_state.quote ? '' : mut_state.quote;

      continue;
    }

    // Inside a group or a substitution (`$(…)`, `$((…))`) a `(` is the shell's
    // own.
    if (!afterOpener && character === '(' && mut_state.depth === 0) {
      return 'a `(` in a `case` pattern that opens no extended-glob group, which bash rejects';
    }

    if (character === ')' && mut_state.depth === 0) {
      return index;
    }

    mut_state.escaped = character === '\\';

    mut_state.quote = character === "'" || character === '"' ? character : '';

    mut_state.depth += character === '(' ? 1 : character === ')' ? -1 : 0;

    // `$` opens a group only as arithmetic's `$((`, a substitution's `$(`
    // having been reported above.
    mut_state.afterOpener =
      GROUP_OPENERS.has(character) &&
      (character !== '$' || chars[index + 2] === '(');
  }

  return 'a `case` clause whose patterns never end in `)`';
};

/**
 * Where a heredoc's body, from `from` on, ends (the start of its delimiter
 * line), and the index after that line; undefined when the delimiter never
 * comes.
 */
const heredocEnd = (
  chars: readonly string[],
  from: number,
  { delimiter, stripTabs }: Heredoc,
): Readonly<{ bodyEnd: number; end: number }> | undefined => {
  const mut_cursor = { at: from };

  while (mut_cursor.at <= chars.length) {
    const lineEnd = indexOfFrom(chars, '\n', mut_cursor.at);

    const line = chars
      .slice(mut_cursor.at, lineEnd === -1 ? chars.length : lineEnd)
      .join('');

    if ((stripTabs ? line.replace(/^\t+/u, '') : line) === delimiter) {
      return {
        bodyEnd: mut_cursor.at,
        end: lineEnd === -1 ? chars.length : lineEnd + 1,
      };
    }

    if (lineEnd === -1) {
      return undefined;
    }

    mut_cursor.at = lineEnd + 1;
  }

  return undefined;
};

/**
 * The commands from `start` on, to the end, or to the `)` that closes the
 * substitution or subshell `opening` (`$(`, `(`) began; `end` is the index
 * after what was read. A problem ends the reading, and names its line counted
 * from `firstLine`, the line `chars` starts on in the script.
 */
const readList = (
  chars: readonly string[],
  start: number,
  opening: string | undefined,
  firstLine = 1,
): ListReading => {
  const mut_commands: (readonly string[])[] = [];

  const mut_assignments: ShellAssignment[] = [];

  const mut_problems: string[] = [];

  const mut_details: CommandDetail[] = [];

  /** The redirections of the command being read, the last one's target to come. */
  let mut_redirections: string[] = [];

  let mut_words: string[] = [];

  let mut_word: string[] = [];

  const mut_heredocs: Heredoc[] = [];

  /**
   * The `case` statements open here, innermost last: reading a clause's
   * patterns up to their `)`, or its commands up to `;;`.
   */
  const mut_cases: ('patterns' | 'commands')[] = [];

  const mut_state = {
    at: start,
    inWord: false,
    skipNextWord: false,
    /** A `case <word>` ended its line, its `in` on the next one. */
    caseAwaitsIn: false,
    /** The skipped word is the target of the last redirection. */
    redirectionTarget: false,
    /** Where the command being read starts, for the line of its problem. */
    commandAt: start,
    /** Where the `case <word>` that {@link caseAwaitsIn} waits on starts. */
    caseAt: start,
  };

  const stopped = (): ListReading =>
    ({
      commands: mut_commands,
      assignments: mut_assignments,
      problems: mut_problems,
      details: mut_details,
      end: chars.length,
    }) as const;

  const lineAt = (at: number): number => lineOf(chars, at) + firstLine - 1;

  const problem = (at: number, what: string): ListReading => {
    mut_problems.push(`line ${lineAt(at)}: ${what}`);

    return stopped();
  };

  const append = (text: string): void => {
    if (!mut_state.inWord && Arr.isEmpty(mut_words)) {
      mut_state.commandAt = mut_state.at;
    }

    mut_word.push(text);

    mut_state.inWord = true;
  };

  const endWord = (): void => {
    if (!mut_state.inWord) {
      return;
    }

    const text = mut_word.join('');

    mut_word = [];

    mut_state.inWord = false;

    if (mut_state.skipNextWord) {
      mut_state.skipNextWord = false;

      if (mut_state.redirectionTarget) {
        mut_state.redirectionTarget = false;

        const last = mut_redirections.pop() ?? '';

        mut_redirections.push(`${last}${text}`);
      }

      return;
    }

    // `in` on the line after `case <word>` opens it.
    if (mut_state.caseAwaitsIn) {
      mut_state.caseAwaitsIn = false;

      if (text === 'in' && Arr.isEmpty(mut_words)) {
        mut_cases.push('patterns');

        return;
      }

      mut_problems.push(
        `line ${lineAt(mut_state.caseAt)}: a \`case <word>\` whose \`in\` does not follow it, with only newlines between`,
      );

      return;
    }

    // `esac` where a command would start closes the innermost `case`.
    if (
      text === 'esac' &&
      Arr.isEmpty(mut_words) &&
      Arr.isNonEmpty(mut_cases)
    ) {
      mut_cases.pop();

      return;
    }

    mut_words.push(text);

    // `case <word> in`, after any reserved word (`then case …`), opens one, its
    // first clause's patterns next.
    if (text !== 'in') {
      return;
    }

    const head = mut_words.slice(commandStart(mut_words));

    if (head[0] !== 'case' || !Arr.isFixedLengthArray(3, head)) {
      return;
    }

    mut_words = [];

    mut_cases.push('patterns');
  };

  /**
   * Ends the command being read, at a newline when `atNewline`. What keeps it
   * from being read is a problem, which ends the reading at the next character.
   */
  const endCommand = (atNewline: boolean): void => {
    endWord();

    mut_state.skipNextWord = false;

    // A blank or comment line between `case <word>` and its `in` ends no
    // command, and keeps it waiting.
    if (Arr.isNonEmpty(mut_words)) {
      const head = mut_words.slice(commandStart(mut_words));

      mut_state.caseAwaitsIn =
        head[0] === 'case' && Arr.isFixedLengthArray(2, head);

      mut_state.caseAt = mut_state.commandAt;
    }

    // Only newlines may come between `case <word>` and its `in`; bash rejects
    // anything else there.
    if (!atNewline && mut_state.caseAwaitsIn) {
      mut_problems.push(
        `line ${lineAt(mut_state.caseAt)}: a \`case <word>\` whose \`in\` does not follow it, with only newlines between`,
      );

      mut_words = [];

      return;
    }

    const { problem: unread } = scanCommand(mut_words);

    if (unread !== undefined) {
      mut_problems.push(`line ${lineAt(mut_state.commandAt)}: ${unread}`);

      mut_words = [];

      return;
    }

    const command = commandWords(mut_words);

    // A declaration is a command itself; what it assigns holds after it.
    mut_assignments.push(
      ...assignmentsOf(
        mut_words,
        mut_commands.length + (command === undefined ? 0 : 1),
      ),
    );

    mut_words = [];

    if (command !== undefined) {
      mut_commands.push(command);

      mut_details.push({
        redirections: mut_redirections,
        inSubstitution: false,
      });
    }

    mut_redirections = [];
  };

  /** Reads a nested list up to its `)`; the index after it, or a problem. */
  const nested = (from: number, what: string): number | ListReading => {
    const inner = readList(chars, from, what, firstLine);

    mut_commands.push(...inner.commands);

    mut_details.push(
      ...inner.details.map((detail) =>
        what === SUBSTITUTION_OPENING
          ? { ...detail, inSubstitution: true }
          : detail,
      ),
    );

    mut_problems.push(...inner.problems);

    return Arr.isNonEmpty(inner.problems) ? stopped() : inner.end;
  };

  /**
   * A `$` expansion at `at`: its text and the index after it, or a problem.
   * Only a command substitution runs anything.
   */
  const readDollar = (at: number, inDoubleQuotes: boolean): DollarReading => {
    const next = chars[at + 1];

    // `$$` is one token, so a `'` after it is no `$'`; a GitHub expression
    // after a `$` is still one.
    if (next === '$' && !isExpressionAt(chars, at + 1)) {
      return { text: '$$', end: at + 2 };
    }

    if (next === '(' && chars[at + 2] === '(') {
      const end = arithmeticEnd(chars, at + 3);

      return end === undefined
        ? problem(at, 'an unterminated `$((`')
        : { text: chars.slice(at, end).join(''), end };
    }

    if (next === '(') {
      const end = nested(at + 2, SUBSTITUTION_OPENING);

      return typeof end === 'number' ? { text: SUBSTITUTION, end } : end;
    }

    if (next === '{') {
      const end =
        chars[at + 2] === '{'
          ? expressionEnd(chars, at + 3)
          : braceEnd(chars, at + 2);

      if (end === undefined) {
        return problem(
          at,
          chars[at + 2] === '{'
            ? 'an unterminated `${{`'
            : 'an unterminated `${`',
        );
      }

      const text = chars.slice(at, end).join('');

      // `${X:-$(cmd)}` runs `cmd`, which this does not read out of it; a
      // GitHub expression is no shell.
      return chars[at + 2] !== '{' && RUNS_SUBSTITUTION.test(text)
        ? problem(
            at,
            'a substitution inside a parameter expansion, which this does not read',
          )
        : { text, end };
    }

    // Inside double quotes `$'` is plain text.
    if (next !== "'" || inDoubleQuotes) {
      return { text: '$', end: at + 1 };
    }

    // `$'…'` takes the escapes a plain `'` does not (`$'a\'b'`).
    const quoted = ansiCQuoted(chars, at + 2);

    return typeof quoted === 'string' ? problem(at, quoted) : quoted;
  };

  /** A backtick substitution from after its opening `` ` ``. */
  const readBacktick = (from: number): number | ListReading => {
    const mut_inner: string[] = [];

    const mut_cursor = { at: from };

    while (mut_cursor.at < chars.length) {
      const character = chars[mut_cursor.at] ?? '';

      if (character === '`') {
        const inner = readList(
          Array.from(mut_inner.join('')),
          0,
          undefined,
          lineAt(from),
        );

        mut_commands.push(...inner.commands);

        mut_details.push(
          ...inner.details.map((detail) => ({
            ...detail,
            inSubstitution: true,
          })),
        );

        mut_problems.push(...inner.problems);

        return Arr.isNonEmpty(inner.problems) ? stopped() : mut_cursor.at + 1;
      }

      const next = chars[mut_cursor.at + 1] ?? '';

      // Inside backticks, a backslash escapes only these three.
      if (character === '\\' && BACKTICK_ESCAPES.has(next)) {
        mut_inner.push(next);

        mut_cursor.at += 2;

        continue;
      }

      mut_inner.push(character);

      mut_cursor.at += 1;
    }

    return problem(from, 'an unterminated `` ` ``');
  };

  /** A double-quoted string from after its opening `"`. */
  const readDoubleQuoted = (from: number): number | ListReading => {
    const mut_cursor = { at: from };

    while (mut_cursor.at < chars.length) {
      const character = chars[mut_cursor.at] ?? '';

      if (character === '"') {
        return mut_cursor.at + 1;
      }

      const next = chars[mut_cursor.at + 1];

      if (character === '\\' && next !== undefined) {
        if (next !== '\n') {
          append(DOUBLE_QUOTE_ESCAPES.has(next) ? next : `\\${next}`);
        }

        mut_cursor.at += 2;

        continue;
      }

      if (character === '$') {
        const expansion = readDollar(mut_cursor.at, true);

        if (isProblem(expansion)) {
          return expansion;
        }

        append(expansion.text);

        mut_cursor.at = expansion.end;

        continue;
      }

      if (character === '`') {
        const end = readBacktick(mut_cursor.at + 1);

        if (typeof end !== 'number') {
          return end;
        }

        append(SUBSTITUTION);

        mut_cursor.at = end;

        continue;
      }

      append(character);

      mut_cursor.at += 1;
    }

    return problem(from, 'an unterminated `"`');
  };

  /** The heredoc bodies after a newline at `from`; the index after them. */
  const skipHeredocs = (from: number): number | ListReading => {
    const mut_cursor = { at: from };

    for (const heredoc of mut_heredocs.splice(0)) {
      const bodyStart = mut_cursor.at;

      const found = heredocEnd(chars, bodyStart, heredoc);

      if (found === undefined) {
        return problem(
          bodyStart,
          `a heredoc whose \`${heredoc.delimiter}\` never comes`,
        );
      }

      const body = chars.slice(bodyStart, found.bodyEnd).join('');

      if (!heredoc.quoted && RUNS_SUBSTITUTION.test(body)) {
        return problem(
          bodyStart,
          'a heredoc whose body runs a substitution; quote its delimiter, or move the command out of it',
        );
      }

      mut_cursor.at = found.end;
    }

    return mut_cursor.at;
  };

  /**
   * A redirection operator at `at`, written from `from` (the first `<` of
   * `<<<`); the index after it.
   */
  const readRedirection = (at: number, from: number = at): number => {
    // A file descriptor written against the operator (`2>`) is no word.
    const descriptor =
      mut_state.inWord && mut_word.every((part) => DIGIT.test(part))
        ? mut_word.join('')
        : '';

    if (descriptor === '') {
      endWord();
    } else {
      mut_word = [];

      mut_state.inWord = false;
    }

    const mut_cursor = { at: at + 1 };

    while (REDIRECTION_TAIL.has(chars[mut_cursor.at] ?? '')) {
      mut_cursor.at += 1;
    }

    // `&>` is read from its `>`.
    const both = chars[at] === '>' && chars[at - 1] === '&' ? '&' : '';

    // `2>&1`, `>&-`: the target is a descriptor, not a word.
    if (
      chars[mut_cursor.at - 1] === '&' &&
      DESCRIPTOR.test(chars[mut_cursor.at] ?? '')
    ) {
      while (DESCRIPTOR.test(chars[mut_cursor.at] ?? '')) {
        mut_cursor.at += 1;
      }

      mut_redirections.push(
        `${descriptor}${both}${chars.slice(from, mut_cursor.at).join('')}`,
      );

      return mut_cursor.at;
    }

    mut_redirections.push(
      `${descriptor}${both}${chars.slice(from, mut_cursor.at).join('')}`,
    );

    mut_state.skipNextWord = true;

    mut_state.redirectionTarget = true;

    return mut_cursor.at;
  };

  /** A heredoc's `<<` at `at`; the index after its delimiter. */
  const readHeredocStart = (at: number): number => {
    endWord();

    const stripTabs = chars[at + 2] === '-';

    const mut_cursor = { at: at + (stripTabs ? 3 : 2) };

    while (chars[mut_cursor.at] === ' ' || chars[mut_cursor.at] === '\t') {
      mut_cursor.at += 1;
    }

    const mut_delimiter: string[] = [];

    while (
      mut_cursor.at < chars.length &&
      !WORD_END.has(chars[mut_cursor.at] ?? '')
    ) {
      mut_delimiter.push(chars[mut_cursor.at] ?? '');

      mut_cursor.at += 1;
    }

    const written = mut_delimiter.join('');

    mut_heredocs.push({
      delimiter: written.replaceAll(/["'\\]/gu, ''),
      stripTabs,
      quoted: /["'\\]/u.test(written),
    });

    return mut_cursor.at;
  };

  /** The index past the blank, newline or comment at `at` between clauses. */
  const pastCaseSpace = (at: number): number | ListReading => {
    if (chars[at] === '#') {
      const lineEnd = indexOfFrom(chars, '\n', at);

      return lineEnd === -1 ? chars.length : lineEnd;
    }

    // A heredoc opened on the line `;;` ends has its body here.
    return chars[at] === '\n' ? skipHeredocs(at + 1) : at + 1;
  };

  /**
   * A `case` clause's patterns from `at`, up to and past their `)`, or the
   * `esac` that ends the statement; the index after them.
   */
  const readCasePatterns = (at: number): number | ListReading => {
    const mut_cursor = { at };

    // Blanks, newlines and comments come between the clauses.
    while (
      CASE_SPACE.has(chars[mut_cursor.at] ?? '') ||
      chars[mut_cursor.at] === '#'
    ) {
      const next = pastCaseSpace(mut_cursor.at);

      if (typeof next !== 'number') {
        return next;
      }

      mut_cursor.at = next;
    }

    const rest = chars.slice(mut_cursor.at, mut_cursor.at + 5).join('');

    if (rest.startsWith('esac') && !/^esac[\w-]/u.test(rest)) {
      mut_cases.pop();

      return mut_cursor.at + 4;
    }

    // A clause may open its patterns with `(`, as in `(a) …`.
    const end = patternsEnd(
      chars,
      chars[mut_cursor.at] === '(' ? mut_cursor.at + 1 : mut_cursor.at,
    );

    if (typeof end === 'string') {
      return problem(mut_cursor.at, end);
    }

    mut_cases[mut_cases.length - 1] = 'commands';

    return end + 1;
  };

  while (mut_state.at < chars.length) {
    if (Arr.isNonEmpty(mut_problems)) {
      return stopped();
    }

    const at = mut_state.at;

    const character = chars[at] ?? '';

    if (
      mut_cases.at(-1) === 'patterns' &&
      !mut_state.inWord &&
      Arr.isEmpty(mut_words)
    ) {
      const end = readCasePatterns(at);

      if (typeof end !== 'number') {
        return end;
      }

      mut_state.at = end;

      continue;
    }

    if (opening !== undefined && character === ')') {
      endCommand(false);

      return {
        commands: mut_commands,
        assignments: mut_assignments,
        problems: mut_problems,
        details: mut_details,
        end: at + 1,
      };
    }

    const next = chars[at + 1];

    if (character === '\\') {
      if (next !== '\n') {
        append(next ?? '\\');
      }

      mut_state.at += next === undefined ? 1 : 2;

      continue;
    }

    if (character === "'") {
      const close = indexOfFrom(chars, "'", at + 1);

      if (close === -1) {
        return problem(at, "an unterminated `'`");
      }

      const expressionProblem = chars
        .slice(at + 1, close)
        .map((_, offset) => quotedExpressionProblem(chars, at + 1 + offset))
        .find((found) => found !== undefined);

      if (expressionProblem !== undefined) {
        return problem(at, expressionProblem);
      }

      append(chars.slice(at + 1, close).join(''));

      mut_state.at = close + 1;

      continue;
    }

    if (character === '"') {
      // An empty `""` is still a word.
      append('');

      const end = readDoubleQuoted(at + 1);

      if (typeof end !== 'number') {
        return end;
      }

      mut_state.at = end;

      continue;
    }

    if (character === '`') {
      const end = readBacktick(at + 1);

      if (typeof end !== 'number') {
        return end;
      }

      append(SUBSTITUTION);

      mut_state.at = end;

      continue;
    }

    if (character === '$') {
      const expansion = readDollar(at, false);

      if (isProblem(expansion)) {
        return expansion;
      }

      append(expansion.text);

      mut_state.at = expansion.end;

      continue;
    }

    if (character === '#' && !mut_state.inWord) {
      const lineEnd = indexOfFrom(chars, '\n', at);

      mut_state.at = lineEnd === -1 ? chars.length : lineEnd;

      continue;
    }

    if (character === ' ' || character === '\t') {
      endWord();

      mut_state.at += 1;

      continue;
    }

    if (character === '\n') {
      endCommand(true);

      if (Arr.isNonEmpty(mut_problems)) {
        return stopped();
      }

      const end = skipHeredocs(at + 1);

      if (typeof end !== 'number') {
        return end;
      }

      mut_state.at = end;

      continue;
    }

    if (character === ';') {
      endCommand(false);

      // `;;`, `;&` and `;;&` end a `case` clause's commands.
      const clauseEnd =
        next === ';' ? (chars[at + 2] === '&' ? 3 : 2) : next === '&' ? 2 : 0;

      if (clauseEnd > 0 && mut_cases.at(-1) === 'commands') {
        mut_cases[mut_cases.length - 1] = 'patterns';
      }

      mut_state.at += Math.max(clauseEnd, 1);

      continue;
    }

    if (character === '&') {
      if (next === '>') {
        mut_state.at = readRedirection(at + 1);

        continue;
      }

      endCommand(false);

      mut_state.at += next === '&' ? 2 : 1;

      continue;
    }

    if (character === '|') {
      // `|&` pipes stderr too.
      if (next === '&') {
        mut_redirections.push('|&');
      }

      endCommand(false);

      mut_state.at += next === '|' || next === '&' ? 2 : 1;

      continue;
    }

    if (next === '(' && (character === '<' || character === '>')) {
      const end = nested(at + 2, 'process substitution');

      if (typeof end !== 'number') {
        return end;
      }

      append(SUBSTITUTION);

      mut_state.at = end;

      continue;
    }

    if (character === '<' && next === '<') {
      if (chars[at + 2] === '<') {
        mut_state.at = readRedirection(at + 2, at);

        continue;
      }

      mut_state.at = readHeredocStart(at);

      continue;
    }

    if (character === '<' || character === '>') {
      mut_state.at = readRedirection(at);

      continue;
    }

    if (character === '(') {
      endCommand(false);

      if (Arr.isNonEmpty(mut_problems)) {
        return stopped();
      }

      const end = nested(at + 1, '`(`');

      if (typeof end !== 'number') {
        return end;
      }

      mut_state.at = end;

      continue;
    }

    if (character === ')') {
      endCommand(false);

      mut_state.at += 1;

      continue;
    }

    append(character);

    mut_state.at += 1;
  }

  if (Arr.isNonEmpty(mut_problems)) {
    return stopped();
  }

  if (opening !== undefined) {
    return problem(start, `an unterminated ${opening}`);
  }

  endCommand(false);

  if (Arr.isNonEmpty(mut_problems)) {
    return stopped();
  }

  return Arr.isNonEmpty(mut_heredocs)
    ? problem(chars.length, 'a heredoc with no body')
    : {
        commands: mut_commands,
        assignments: mut_assignments,
        problems: mut_problems,
        details: mut_details,
        end: chars.length,
      };
};

/** What {@link readList} is told it reads for a `$(`, which captures output. */
const SUBSTITUTION_OPENING = '`$(`';

/** What a substitution's word reads, its commands having been read apart. */
const SUBSTITUTION = '$(…)';

const BACKTICK_ESCAPES: ReadonlySet<string> = new Set<string>(['`', '\\', '$']);

const DOUBLE_QUOTE_ESCAPES: ReadonlySet<string> = new Set<string>([
  '$',
  '`',
  '"',
  '\\',
]);

const REDIRECTION_TAIL: ReadonlySet<string> = new Set<string>(['>', '&', '|']);

const WORD_END: ReadonlySet<string> = new Set<string>([
  ' ',
  '\t',
  '\n',
  ';',
  '&',
  '|',
  '<',
  '>',
  '(',
  ')',
]);

const DIGIT = /^\d$/u;

/** A command substitution, `$(` but not the `$((` of arithmetic, or a backtick. */
const RUNS_SUBSTITUTION = /\$\((?!\()|`/u;

const CASE_SPACE: ReadonlySet<string> = new Set<string>([' ', '\t', '\n']);

const DESCRIPTOR = /^[\d-]$/u;

const ASSIGNMENT = /^[A-Za-z_]\w*=/u;

/** Builtins whose arguments may be assignments that set variables. */
const DECLARATION_BUILTINS: ReadonlySet<string> = new Set<string>([
  'declare',
  'export',
  'local',
  'readonly',
  'typeset',
]);

const LEADING_RESERVED: ReadonlySet<string> = new Set<string>([
  'if',
  'then',
  'else',
  'elif',
  'do',
  'while',
  'until',
  '!',
  '{',
]);

/**
 * The commands that run the command after their own words, each with its
 * options that take the next word as their value.
 *
 * A wrapper is known by its bare name, so one named by path (`/usr/bin/env`) or
 * behind another (`sudo env`) is read as the command it is, as is one that runs
 * a string (`bash -c`, `eval`): what runs inside it is neither read nor
 * reported.
 */
const WRAPPERS: ReadonlyMap<string, ReadonlySet<string>> = new Map<
  string,
  ReadonlySet<string>
>([
  ['env', ENV_VALUE_OPTIONS],
  ['timeout', new Set<string>(['-s', '--signal', '-k', '--kill-after'])],
  [
    'xvfb-run',
    new Set<string>([
      '-n',
      '--server-num',
      '-w',
      '--wait',
      '-e',
      '--error-file',
      '-f',
      '--auth-file',
      '-p',
      '--xauth-protocol',
      '-s',
      '--server-args',
    ]),
  ],
  ['nice', new Set<string>(['-n', '--adjustment'])],
  ['time', new Set<string>(['-o', '--output', '-f', '--format'])],
  ['exec', new Set<string>(['-a'])],
  ['nohup', new Set<string>()],
  ['command', new Set<string>()],
]);

const CLOSING_RESERVED: ReadonlySet<string> = new Set<string>([
  'fi',
  'done',
  'esac',
  '}',
]);

const LOOP_HEADS: ReadonlySet<string> = new Set<string>([
  'for',
  'case',
  'select',
]);
