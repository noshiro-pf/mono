// cspell:ignore esac

import dedent from 'dedent';
import { readShellCommands, readShellScript } from './shell-commands.mjs';

const commands = (script: string): readonly (readonly string[])[] =>
  readShellCommands(script).commands;

describe('readShellCommands', () => {
  test('splits at every separator', () => {
    assert.deepStrictEqual(commands('a 1; b 2 && c || d | e & f\ng'), [
      ['a', '1'],
      ['b', '2'],
      ['c'],
      ['d'],
      ['e'],
      ['f'],
      ['g'],
    ]);
  });

  test('takes the quotes off a word and keeps a quoted run together', () => {
    assert.deepStrictEqual(
      commands('run-s check:md "gen:x -- --all" \'a b\'c'),
      [['run-s', 'check:md', 'gen:x -- --all', 'a bc']],
    );
  });

  test('a quoted separator or `#` separates nothing', () => {
    assert.deepStrictEqual(
      commands('echo "a; b && c # d" \'e | f\' && pnpm run x'),
      [
        ['echo', 'a; b && c # d', 'e | f'],
        ['pnpm', 'run', 'x'],
      ],
    );
  });

  test('a `#` that starts a word starts a comment, one inside a word does not', () => {
    assert.deepStrictEqual(
      commands(dedent`
        # pnpm run commented
        echo a#b # then pnpm run trailing
        pnpm run x
      `),
      [
        ['echo', 'a#b'],
        ['pnpm', 'run', 'x'],
      ],
    );
  });

  test('an apostrophe in a double-quoted string opens nothing', () => {
    assert.deepStrictEqual(commands('echo "can\'t" && pnpm run x'), [
      ['echo', "can't"],
      ['pnpm', 'run', 'x'],
    ]);
  });

  test('a backslash at the end of a line continues the command', () => {
    assert.deepStrictEqual(
      commands('pnpm run \\\n  z:ci-job \\\n  --command x'),
      [['pnpm', 'run', 'z:ci-job', '--command', 'x']],
    );
  });

  test('a quoted string may span lines', () => {
    assert.deepStrictEqual(commands('echo "one\ntwo" && pnpm run x'), [
      ['echo', 'one\ntwo'],
      ['pnpm', 'run', 'x'],
    ]);
  });

  test('the commands of a substitution are commands too, quoted or not', () => {
    assert.deepStrictEqual(
      commands(dedent`
        out="$(cd a && pnpm run x)"
        spaced=$( pnpm run y )
        old=\`pnpm run z\`
        echo "$(echo "$(pnpm run nested)")"
      `),
      [
        ['cd', 'a'],
        ['pnpm', 'run', 'x'],
        ['pnpm', 'run', 'y'],
        ['pnpm', 'run', 'z'],
        ['pnpm', 'run', 'nested'],
        ['echo', '$(…)'],
        ['echo', '$(…)'],
      ],
    );
  });

  test('a process substitution is a command, and its `<` no redirection', () => {
    assert.deepStrictEqual(commands('mapfile -t xs < <(pnpm run list)'), [
      ['pnpm', 'run', 'list'],
      ['mapfile', '-t', 'xs'],
    ]);
  });

  test('an arithmetic expansion runs nothing', () => {
    assert.deepStrictEqual(commands('n=$((n + 1)); echo "$((2 * 3))"'), [
      ['echo', '$((2 * 3))'],
    ]);
  });

  test('a GitHub expression is one word, spaces and all', () => {
    assert.deepStrictEqual(
      commands(
        // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
        'pnpm run z:ci-job --build ${{ matrix.build }} --command "${{ matrix.command }}"',
      ),
      [
        [
          'pnpm',
          'run',
          'z:ci-job',
          '--build',
          // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
          '${{ matrix.build }}',
          '--command',
          // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
          '${{ matrix.command }}',
        ],
      ],
    );
  });

  test('a parameter expansion stays as written', () => {
    // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
    assert.deepStrictEqual(commands('pnpm run "${COMMAND}" $NAME ${A:-b c}'), [
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      ['pnpm', 'run', '${COMMAND}', '$NAME', '${A:-b c}'],
    ]);
  });

  test('assignments and redirections are not words of the command', () => {
    assert.deepStrictEqual(
      commands(
        'CI=true FOO="a b" pnpm run x > out.txt 2>&1 < in.txt &>> all.log',
      ),
      [['pnpm', 'run', 'x']],
    );
  });

  test('an assignment alone is no command', () => {
    assert.deepStrictEqual(commands('A=1\nB="$(pnpm run x)"'), [
      ['pnpm', 'run', 'x'],
    ]);
  });

  test('the reserved words around a command are not part of it', () => {
    assert.deepStrictEqual(
      commands(dedent`
        if ! pnpm run x; then
          echo failed
        elif pnpm run y; then :
        else
          { pnpm run z; }
        fi
        while read -r line; do pnpm run "$line"; done < list.txt
        for app in a b; do (cd "$app" && pnpm run w); done
      `),
      [
        ['pnpm', 'run', 'x'],
        ['echo', 'failed'],
        ['pnpm', 'run', 'y'],
        [':'],
        ['pnpm', 'run', 'z'],
        ['read', '-r', 'line'],
        ['pnpm', 'run', '$line'],
        ['cd', '$app'],
        ['pnpm', 'run', 'w'],
      ],
    );
  });

  test('a `case` statement’s patterns are not commands, and its `)` closes nothing', () => {
    assert.deepStrictEqual(
      commands(dedent`
        case "$x" in
          # a comment between clauses
          a | 'b c') pnpm run first ;;
          (d) pnpm run second
            echo more ;&
          *) ;;
        esac
        echo "$(case $y in e) pnpm run inside;; esac)"
        pnpm run after
      `),
      [
        ['pnpm', 'run', 'first'],
        ['pnpm', 'run', 'second'],
        ['echo', 'more'],
        ['pnpm', 'run', 'inside'],
        ['echo', '$(…)'],
        ['pnpm', 'run', 'after'],
      ],
    );
  });

  test('a wrapper and its options are not the command it runs', () => {
    for (const script of [
      'env NODE_OPTIONS=--max-old-space-size=8192 pnpm run x',
      'env -i pnpm run x',
      'env -a name pnpm run x',
      'env --argv0 name pnpm run x',
      'env -aS pnpm run x',
      'env -iu FOO pnpm run x',
      'timeout -vs KILL 600 pnpm run x',
      'env -u S pnpm run x',
      'env -uS pnpm run x',
      'env -iuS pnpm run x',
      'env --unset=S pnpm run x',
      'timeout --signal=KILL 600 pnpm run x',
      'timeout -s KILL 600 pnpm run x',
      'xvfb-run -w 3 pnpm run x',
      'xvfb-run --server-num 99 pnpm run x',
      'nice -n 10 env CI=1 pnpm run x',
      'exec -a name pnpm run x',
      'time -p pnpm run x',
    ] as const) {
      assert.deepStrictEqual(commands(script), [['pnpm', 'run', 'x']]);
    }
  });

  test('a `case` after a reserved word, or with `in` on the next line, is read', () => {
    assert.deepStrictEqual(
      commands(dedent`
        echo "$(if true; then case $y in e) pnpm run inside;; esac; fi)"
        case $x
        in a) pnpm run next-line;; esac
        case $z in @(a|b) | c\\)) pnpm run grouped;; esac
      `),
      [
        ['true'],
        ['pnpm', 'run', 'inside'],
        ['echo', '$(…)'],
        ['pnpm', 'run', 'next-line'],
        ['pnpm', 'run', 'grouped'],
      ],
    );
  });

  test('`command -v` runs nothing, and a blank line may come before `in`', () => {
    assert.deepStrictEqual(
      commands(
        'command -v pnpm run x\ncase $x\n\n# c\nin a) pnpm run y;; esac',
      ),
      [['pnpm', 'run', 'y']],
    );
  });

  test('`command` with `-v` or `-V` among its options runs nothing', () => {
    for (const script of [
      'command -V pnpm run x',
      'command -pv pnpm run x',
      'command -p -v pnpm run x',
      'command -pV pnpm run x',
    ] as const) {
      assert.deepStrictEqual(commands(script), []);
    }
  });

  test('reads ANSI-C quoting with its escapes, in a word and in a pattern', () => {
    assert.deepStrictEqual(
      commands(
        `${String.raw`echo $'a\'b\n' x`}\npnpm run x # don't\n${String.raw`case $y in $'c\'') pnpm run c;; esac`}`,
      ),
      [
        ['echo', "a'b\n", 'x'],
        ['pnpm', 'run', 'x'],
        ['pnpm', 'run', 'c'],
      ],
    );
  });

  test('decodes the single-character ANSI-C escapes, which spell no command', () => {
    assert.deepStrictEqual(
      commands(String.raw`tr -d $'\r' && printf $'\e[1m\a\?'`),
      [
        ['tr', '-d', '\r'],
        ['printf', '\u{1B}[1m\u{7}?'],
      ],
    );
  });

  test('decodes octal and hexadecimal ANSI-C escapes', () => {
    assert.deepStrictEqual(
      commands(String.raw`$'\x70npm' run x && printf $'\033[1m\x1b'`),
      [
        ['pnpm', 'run', 'x'],
        ['printf', '\u{1B}[1m\u{1B}'],
      ],
    );
  });

  test('skips the body of a heredoc opened on the line `;;` ends', () => {
    assert.deepStrictEqual(
      readShellCommands(
        "case $x in\n a) cat <<'EOF';;\nhello (world)\nEOF\n b) pnpm run b;;\nesac",
      ),
      {
        commands: [['cat'], ['pnpm', 'run', 'b']],
        assignments: [],
        problems: [],
      },
    );
  });

  test('a GitHub expression in single quotes is skipped, unless it holds a quote', () => {
    assert.deepStrictEqual(
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      commands("echo '${{ inputs.a }}' $'${{ inputs.b }}' && pnpm run a"),
      [
        // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
        ['echo', '${{ inputs.a }}', '${{ inputs.b }}'],
        ['pnpm', 'run', 'a'],
      ],
    );
  });

  test("`$$` is one token, so a `'` after it is a plain quote", () => {
    assert.deepStrictEqual(commands(String.raw`echo $$'a\' && pnpm run x #'`), [
      ['echo', '$$a\\'],
      ['pnpm', 'run', 'x'],
    ]);

    assert.deepStrictEqual(
      commands(String.raw`case $x in $$'a\') pnpm run a;; esac`),
      [['pnpm', 'run', 'a']],
    );
  });

  test('a GitHub expression after a `$` is still one', () => {
    assert.deepStrictEqual(
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      commands("echo $${{ inputs.a || 'x' }} && pnpm run y"),
      [
        // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
        ['echo', "$${{ inputs.a || 'x' }}"],
        ['pnpm', 'run', 'y'],
      ],
    );

    assert.deepStrictEqual(
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      commands("case $x in $${{ fromJSON('(') }}) pnpm run a;; esac"),
      [['pnpm', 'run', 'a']],
    );
  });

  test.each([
    ["echo '${{ inputs.a'", 'an unterminated `${{`'],
    ['echo ${{ inputs.a', 'an unterminated `${{`'],
    ["echo $'abc\\", "an unterminated `$'`"],
  ] as const)('reports %s as %s', (script, reason) => {
    assert.include(readShellCommands(script).problems[0], reason);
  });

  test("`$'` inside double quotes is plain text", () => {
    assert.deepStrictEqual(commands('echo "user$\'s home"\npnpm run x'), [
      ['echo', "user$'s home"],
      ['pnpm', 'run', 'x'],
    ]);
  });

  test('a lone `-` ends `env`’s options, as `--` does', () => {
    assert.deepStrictEqual(commands('env - -S x'), [['-S', 'x']]);

    assert.deepStrictEqual(commands('exec - pnpm run x'), [
      ['-', 'pnpm', 'run', 'x'],
    ]);
  });

  test('`command` alone, or with `-p` alone, runs the command after it', () => {
    for (const script of [
      'command pnpm run x',
      'command -p pnpm run x',
      'command -- pnpm run x',
    ] as const) {
      assert.deepStrictEqual(commands(script), [['pnpm', 'run', 'x']]);
    }
  });

  test('a `)` escaped inside double quotes ends no `case` pattern, and `[` is a plain character', () => {
    assert.deepStrictEqual(
      commands(dedent`
        case $x in "a\")") pnpm run quoted;; esac
        case $x in []]) pnpm run bracket;; esac
        case $x in ["]"]) pnpm run quoted-bracket;; esac
        case $x in a[) pnpm run first;; b]) pnpm run second;; esac
        case $n in $((1 + (2)))) pnpm run arithmetic;; esac
        case $x in \${{ fromJSON('["a"]')[0] }}) pnpm run expression;; esac
        case $x in \${y:-)}|\${z:-(}) pnpm run parameter;; esac
      `),
      [
        ['pnpm', 'run', 'quoted'],
        ['pnpm', 'run', 'bracket'],
        ['pnpm', 'run', 'quoted-bracket'],
        ['pnpm', 'run', 'first'],
        ['pnpm', 'run', 'second'],
        ['pnpm', 'run', 'arithmetic'],
        ['pnpm', 'run', 'expression'],
        ['pnpm', 'run', 'parameter'],
      ],
    );
  });

  test('a GitHub expression holding `$(` is no substitution', () => {
    assert.deepStrictEqual(
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      readShellCommands("echo ${{ format('$(x) `y`', 1) }}").problems,
      [],
    );
  });

  test('arithmetic in a heredoc runs nothing', () => {
    assert.deepStrictEqual(
      readShellCommands('cat <<EOF\nTotal: $((a + b))\nEOF\npnpm run x'),
      {
        commands: [['cat'], ['pnpm', 'run', 'x']],
        assignments: [],
        problems: [],
      },
    );
  });

  test('keeps an assignment after a reserved word or through export', () => {
    assert.deepStrictEqual(
      readShellCommands(
        'if [ -f a ]; then f=a.mts; else f=b.mts; fi; export G=c readonly; local h=d',
      ).assignments,
      [
        ['f', 'a.mts'],
        ['f', 'b.mts'],
        ['G', 'c'],
        ['h', 'd'],
      ],
    );
  });

  test('keeps what an assignment alone sets, and not one inside $(…)', () => {
    const reading = readShellCommands(
      'f="$DIR/a b.mts"; FOO=1 node "$f"; x=$(y=2; echo "$y"); g=1 h=2',
    );

    assert.deepStrictEqual(reading.assignments, [
      ['f', '$DIR/a b.mts'],
      ['x', '$(…)'],
      ['g', '1'],
      ['h', '2'],
    ]);

    assert.deepStrictEqual(reading.commands, [
      ['node', '$f'],
      ['echo', '$y'],
    ]);
  });

  test("a heredoc's body is text, not commands", () => {
    assert.deepStrictEqual(
      commands(dedent`
        cat <<'EOF' > notes.md
        then pnpm run not:this
        EOF
        cat <<-END
        	pnpm run nor:this
        	END
        pnpm run after
      `),
      [['cat'], ['cat'], ['pnpm', 'run', 'after']],
    );
  });

  test('a here-string is a word for the command, not a command', () => {
    assert.deepStrictEqual(commands('grep -q x <<< "pnpm run no"'), [
      ['grep', '-q', 'x'],
    ]);
  });

  test('reads by code point, so a character outside the BMP moves nothing', () => {
    assert.deepStrictEqual(commands('echo "🎉" 🎉 # pnpm run commented'), [
      ['echo', '🎉', '🎉'],
    ]);
  });

  test.each([
    ['an unterminated single quote', "echo 'abc"],
    ['an unterminated double quote', 'echo "abc'],
    ['an unterminated substitution', 'echo $(pnpm run x'],
    ['an unterminated backtick', 'echo `pnpm run x'],
    ['an unterminated heredoc', 'cat <<EOF\nabc'],
    // eslint-disable-next-line no-template-curly-in-string -- a shell parameter expansion, not a template.
    ['a substitution inside a parameter expansion', 'echo ${X:-$(pnpm run x)}'],
    ['a `case` clause whose patterns never end', 'case $x in\n a b c'],
    ['`env -S`, whose string is split into words', 'env -S "pnpm run x"'],
    ['`env -iS`', 'env -iS "pnpm run x"'],
    ['`env -S` joined to its string', 'env -S"pnpm run x"'],
    ['`env --split-string=`', 'env --split-string="pnpm run x"'],
    ['`env --split-string`', 'env --split-string "pnpm run x"'],
    ['`env` abbreviating `--split-string`', 'env --sp "pnpm run x"'],
    ['`case <word>` before a `;`', 'case $x; in a) pnpm run x;; esac'],
    [
      'a `case <word>` whose next line starts with another word',
      'case x\necho hi\npnpm run y',
    ],
    [
      'a substitution in a `case` pattern',
      'case $x in $(pnpm run x)) echo;; esac',
    ],
    [
      'an unterminated GitHub expression in a pattern',
      'case $x in ${{ a) pnpm run x;; esac',
    ],
    [
      'a substitution in a parameter expansion in a pattern',
      // eslint-disable-next-line no-template-curly-in-string -- a shell parameter expansion, not a template.
      'case $x in ${y:-$(pnpm run x)}) echo;; esac',
    ],
    [
      'an unterminated parameter expansion in a pattern',

      'case $x in ${y) echo;; esac',
    ],
    [
      'an escaped `$` before a `(` in a pattern',
      String.raw`case $x in \$(a)) pnpm run x;; esac`,
    ],
    [
      'an escaped `@` before a `(` in a pattern',
      String.raw`case $x in \@(a)) pnpm run x;; esac`,
    ],
    [
      'a backtick substitution in a quoted `case` pattern',
      'case $x in "`pnpm run x`") echo;; esac',
    ],
    ['an unterminated ANSI-C quoted string', "echo $'abc"],
    [
      'an ANSI-C escape this does not decode',
      String.raw`echo $'\u0070npm' run x`,
    ],
    [
      'a NUL in ANSI-C quoting, where bash cuts the string',
      String.raw`$'pnpm\0junk' run x`,
    ],
    ['a non-ASCII byte in ANSI-C quoting', String.raw`$'\777' x`],
    [
      'a GitHub expression holding a quote in single quotes',
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      "echo '${{ format('a; pnpm run b') }}'",
    ],
    [
      'an expression opened in single quotes and closed past the quote',
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      "echo '${{' && pnpm run a && echo '}}'",
    ],
    [
      'a GitHub expression holding a quote in ANSI-C quoting',
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      "echo $'${{ format('a;b') }}'",
    ],
    [
      'a GitHub expression holding a quote in a single-quoted pattern',
      // eslint-disable-next-line no-template-curly-in-string -- a GitHub Actions expression, not a template.
      "case $x in '${{ fromJSON('(') }}') pnpm run a;; esac",
    ],
    [
      'an unterminated ANSI-C quoted string in a pattern',
      "case $x in $'a) echo;; esac",
    ],
    ['an abbreviated value option of `env`', 'env --un FOO pnpm run x'],
    [
      'an abbreviated value option of `timeout`',
      'timeout --sig KILL 600 pnpm run x',
    ],
    [
      'an abbreviation of several `xvfb-run` options',
      'xvfb-run --a pnpm run a',
    ],
    ['`env -C`, which moves elsewhere', 'env -C libs/a pnpm run x'],
    ['`env` abbreviating `--chdir`', 'env --ch libs/a pnpm run x'],
    ['`env -C` in a cluster', 'env -iC libs/a pnpm run x'],
    [
      'a `(` opening no extended-glob group in a pattern',
      'case $x in [(]*) pnpm run x;; esac',
    ],
    ['`case <word>` before `&&`', 'case $x && in a) pnpm run x;; esac'],
    ['`case <word>` before `|`', 'case $x | in a) pnpm run x;; esac'],
    [
      '`case <word>` before a `;` after a blank line',
      'case $x\n\n; in a) pnpm run x;; esac',
    ],
    [
      'a heredoc whose body would run a substitution',
      'cat <<EOF\n$(pnpm run x)\nEOF',
    ],
  ] as const)('reports %s rather than reading past it', (_, script) => {
    assert.isNotEmpty(readShellCommands(script).problems);
  });

  test('reports a problem once, on its own line, and reads nothing after it', () => {
    assert.deepStrictEqual(readShellCommands('env -S x\n'), {
      commands: [],
      assignments: [],
      problems: [
        'line 1: `env -S` / `--split-string`, whose string this does not split into a command',
      ],
    });

    assert.deepStrictEqual(
      readShellCommands('env -S x (pnpm run y)').commands,
      [],
    );

    assert.lengthOf(readShellCommands('case $x;').problems, 1);

    assert.deepStrictEqual(readShellCommands('env \\\n  -S x').problems, [
      'line 1: `env -S` / `--split-string`, whose string this does not split into a command',
    ]);

    assert.deepStrictEqual(
      readShellCommands('echo a\necho b\necho `env -S x`').problems,
      [
        'line 3: `env -S` / `--split-string`, whose string this does not split into a command',
      ],
    );

    assert.deepStrictEqual(
      readShellCommands(
        'case $x in\n  a) pnpm run a ;;\n  "$(x)"|b) pnpm run b ;;\nesac',
      ).problems,
      ['line 3: a substitution in a `case` pattern, which this does not read'],
    );
  });

  test('a script it reads whole has no problems', () => {
    assert.deepStrictEqual(
      readShellCommands('echo "a" && pnpm run x # done').problems,
      [],
    );
  });
});

describe(readShellScript, () => {
  test('lists an assignment on its own, before the command after it', () => {
    assert.deepStrictEqual(
      readShellScript('f="./tools/a.mts"; node "$f"\nf=./b.mts\nnode "$f"'),
      {
        commands: [
          ['node', '$f'],
          ['node', '$f'],
        ],
        problems: [],
        assignments: [
          { name: 'f', value: './tools/a.mts', before: 0 },
          { name: 'f', value: './b.mts', before: 1 },
        ],
        details: [
          { redirections: [], inSubstitution: false },
          { redirections: [], inSubstitution: false },
        ],
      },
    );
  });

  test('lists an assignment after a reserved word or behind export', () => {
    assert.deepStrictEqual(
      readShellScript('if true; then f=./a.mts; fi; export -n g=./b.mts')
        .assignments,
      [
        { name: 'f', value: './a.mts', before: 1 },
        { name: 'g', value: './b.mts', before: 2 },
      ],
    );
  });

  test('leaves out an assignment before a command, and one in a subshell', () => {
    assert.deepStrictEqual(
      readShellScript('FOO=./tools/a.mts node ./x.mjs; y="$(g=1; node "$g")"')
        .assignments,
      [{ name: 'y', value: '$(…)', before: 2 }],
    );
  });
});

/** Each command of `script`, its words joined, with its details. */
const detailsOf = (script: string) =>
  readShellScript(script).commands.map((words, index) => [
    words.join(' '),
    readShellScript(script).details[index],
  ]);

describe('readShellScript details', () => {
  test('keeps each command’s redirections in order, the descriptor, operator and target', () => {
    assert.deepStrictEqual(
      detailsOf(
        'a 2>&1 >/dev/null; b &> "log file"; c 2> "$errors" >&2; d <<< "$x"; e |& f',
      ),
      [
        ['a', { redirections: ['2>&1', '>/dev/null'], inSubstitution: false }],
        ['b', { redirections: ['&>log file'], inSubstitution: false }],
        ['c', { redirections: ['2>$errors', '>&2'], inSubstitution: false }],
        ['d', { redirections: ['<<<$x'], inSubstitution: false }],
        ['e', { redirections: ['|&'], inSubstitution: false }],
        ['f', { redirections: [], inSubstitution: false }],
      ],
    );
  });

  test('says which commands run inside a command substitution, nested ones and backticks too', () => {
    assert.deepStrictEqual(
      detailsOf(
        'x="$(gh api a 2>&1)"; y=`b 2>&1`; z=$( (c; d) | e ); f <(g); h',
      ),
      [
        ['gh api a', { redirections: ['2>&1'], inSubstitution: true }],
        ['b', { redirections: ['2>&1'], inSubstitution: true }],
        ['c', { redirections: [], inSubstitution: true }],
        ['d', { redirections: [], inSubstitution: true }],
        ['e', { redirections: [], inSubstitution: true }],
        ['g', { redirections: [], inSubstitution: false }],
        ['f $(…)', { redirections: [], inSubstitution: false }],
        ['h', { redirections: [], inSubstitution: false }],
      ].map(([words, detail]) => [words, detail] as const),
    );
  });
});
