// Each component of this library beside Blueprint React's for the same props,
// read by `blueprint-markup.test.tsx`, which compares their markup, and by
// `visual-parity.test.tsx`, which compares how they are drawn.
import * as Blueprint from '@blueprintjs/core';
import * as BlueprintDatetime from '@blueprintjs/datetime';
import {
  AnchorButton,
  BpText,
  Button,
  ButtonGroup,
  Callout,
  Card,
  Checkbox,
  Collapse,
  ControlGroup,
  DateInput,
  DatePicker,
  DateRangeInput,
  DateRangePicker,
  FileInput,
  formatDateText,
  FormGroup,
  HtmlSelect,
  HtmlTable,
  Icon,
  InputGroup,
  Label,
  Menu,
  MenuItem,
  Navbar,
  NavbarGroup,
  NonIdealState,
  NumericInput,
  NumericInputView,
  Radio,
  RadioGroup,
  RangeSlider,
  SegmentedControl,
  Spinner,
  SpinnerSize,
  Switch,
  Tabs,
  Tag,
  TagInput,
  TextArea,
  TimePicker,
  type IconName,
  type IconName20,
} from 'blueprint-synstate';
import { createElement as h, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { constant, type JSX } from 'synstate-dom';
import { expectType } from 'ts-data-forge';

/**
 * Renders `element` with Blueprint React into `container` at once, and returns
 * what unmounts it.
 */
export const mountBlueprint = (
  element: () => ReactElement,
  container: HTMLElement,
): (() => void) => {
  const root = createRoot(container);

  const unmount = (): void => {
    root.unmount();
  };

  try {
    flushSync(() => {
      root.render(element());
    });
  } catch (error) {
    unmount();

    throw error;
  }

  return unmount;
};

type Case = readonly [
  name: string,
  theirs: Readonly<{
    element: () => ReactElement;
    /**
     * Where this library differs from Blueprint on purpose: each line of
     * Blueprint's markup is read as what these make of it, and left out where
     * one returns `undefined`. Each says why.
     */
    deliberate: readonly ((line: string) => string | undefined)[];
  }>,
  ours: () => JSX.Element,
];

/** A disabled `<button>` is out of the tab order without `tabindex`. */
export const disabledButtonTabIndex = (line: string): string =>
  /^\s*button\.[\w.-]*\.bp6-disabled\b/u.test(line)
    ? line.replace('[tabindex=-1]', '')
    : line;

/**
 * The weekday heads Blueprint draws by default, date-fns's two-letter short
 * names in `en-US` (`Su`), which `Intl` has no format for.
 *
 * Every picker case gives them to this library's picker through `weekdayNames`.
 * The plain `DatePicker` case leaves Blueprint's picker its default, to check
 * that these are it: if that case fails on the heads alone,
 * Blueprint's default has changed, and so must these. The other cases give them
 * to Blueprint's too, through its formatter, so that they compare the rest of
 * the picker whatever that default is.
 */
const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const blueprintWeekdayName = (date: Date): string =>
  WEEKDAY_NAMES[date.getDay()];

const ignore = (): void => {};

/** The `<span>` this library puts its select in, so that a label may hold it. */
const htmlSelectWrapper = (line: string): string =>
  line.replace(
    /^\s*div(?=[\w.-]*\.bp6-html-select\b)/u,
    (match) => `${match.slice(0, -'div'.length)}span`,
  );

/**
 * Blueprint points a tab with no panel at a panel id that is never rendered,
 * and says whether it is expanded; this library says neither of a tab that
 * controls nothing. For a case whose tabs all have no panel.
 */
const noPanelControlled = (line: string): string =>
  line
    .replace(/\[aria-controls=#missing\]/u, '')
    .replace(/\[aria-expanded=(?:true|false)\]/u, '');

/**
 * Where Blueprint leaves nothing in the tab order, this library keeps one item
 * there so that the control can be reached by the keyboard: the first title of
 * `Tabs` with no tab chosen, and the first enabled option of a
 * `SegmentedControl` with none chosen and the first disabled, or with the
 * chosen option disabled. Blueprint's `SegmentedControl` gives `tabindex=0` to
 * the chosen option, or with none chosen to the first, and its `Button` turns
 * that into `-1` on a disabled one. For a case with one item that can take the
 * focus.
 */
const fallbackTabStop = (line: string): string =>
  /^\s*(?:div\.bp6-tab\[|button\.(?![\w.-]*\.bp6-disabled\b))/u.test(line)
    ? line.replace('[tabindex=-1]', '[tabindex=0]')
    : line;

/** A date for Blueprint React's pickers, which take a `Date`. */
const blueprintDate = (isoLocal: string): Date => new Date(isoLocal);

/** Shortcuts of a date picker's case: the last is out of its range. */
const shortcutCases = [
  { label: 'Today', value: '2026-10-08T23:59' },
  { label: 'In a week', value: '2026-10-15T23:59' },
  { label: 'Next year', value: '2027-10-08T23:59' },
] as const;

/** A range picker's case: its name, the days, and the options set. */
type RangeCase = readonly [
  name: string,
  days: readonly [start: string, end: string],
  options: Readonly<{
    minDate?: string;
    maxDate?: string;
    disabled?: boolean;
    fill?: boolean;
  }>,
];

/** Blueprint's `minDate` and `maxDate` for the bounds of a case that has them. */
const blueprintBounds = ({
  minDate,
  maxDate,
}: RangeCase[2]): Readonly<{ minDate?: Date; maxDate?: Date }> =>
  ({
    ...(minDate === undefined
      ? {}
      : { minDate: blueprintDate(`${minDate}T00:00`) }),
    ...(maxDate === undefined
      ? {}
      : { maxDate: blueprintDate(`${maxDate}T00:00`) }),
  }) as const;

/** Every icon this library draws, so that each path is compared with Blueprint's. */
const allIcons = [
  'add',
  'archive',
  'automatic-updates',
  'camera',
  'caret-right',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'chevron-up',
  'clipboard',
  'cog',
  'comment',
  'confirm',
  'cross',
  'desktop',
  'disable',
  'double-caret-vertical',
  'double-chevron-down',
  'double-chevron-up',
  'duplicate',
  'edit',
  'error',
  'export',
  'eye-off',
  'eye-open',
  'filter-list',
  'flash',
  'greater-than-or-equal-to',
  'help',
  'home',
  'import',
  'info-sign',
  'key',
  'less-than-or-equal-to',
  'lock',
  'log-out',
  'maximize',
  'minimize',
  'moon',
  'plus',
  'refresh',
  'reset',
  'saved',
  'search',
  'send-message',
  'small-cross',
  'sort',
  'sort-asc',
  'sort-desc',
  'star',
  'tick',
  'timeline-events',
  'trash',
  'unarchive',
  'unlock',
  'user',
  'warning-sign',
] as const satisfies readonly IconName[];

// A name added to the library and not here fails this.
expectType<(typeof allIcons)[number], IconName>('=');

/** Every icon this library also draws from the 20px paths. */
const allLargeIcons = [
  'archive',
  'confirm',
  'disable',
  'error',
  'eye-off',
  'eye-open',
  'lock',
  'reset',
  'search',
  'small-cross',
  'timeline-events',
  'trash',
  'unarchive',
  'warning-sign',
] as const satisfies readonly IconName20[];

expectType<(typeof allLargeIcons)[number], IconName20>('=');

export const cases: readonly Case[] = [
  [
    'Button',
    {
      element: () =>
        h(Blueprint.Button, {
          text: 'Go',
          intent: 'primary',
          icon: 'cog',
          endIcon: 'chevron-down',
        }),
      deliberate: [],
    },
    () => (
      <Button
        endIcon={'chevron-down'}
        icon={'cog'}
        intent={'primary'}
        text={constant('Go')}
      />
    ),
  ],
  [
    'Button, minimal, small and filling',
    {
      element: () =>
        h(Blueprint.Button, {
          text: 'Go',
          variant: 'minimal',
          size: 'small',
          fill: true,
          disabled: true,
        }),
      deliberate: [disabledButtonTabIndex],
    },
    () => (
      <Button
        disabled={constant(true)}
        fill
        size={'small'}
        text={constant('Go')}
        variant={constant('minimal')}
      />
    ),
  ],
  [
    'Button that toggles a region, with an icon',
    {
      element: () =>
        h(Blueprint.Button, {
          'aria-controls': 'region',
          'aria-expanded': true,
          'aria-label': 'Labels',
          icon: 'double-chevron-up',
        }),
      deliberate: [],
    },
    () => (
      <Button
        aria-controls={constant('region')}
        aria-expanded={constant('true')}
        aria-label={constant('Labels')}
        icon={'double-chevron-up'}
      />
    ),
  ],
  [
    'Collapse, open',
    {
      element: () =>
        h(
          Blueprint.Collapse,
          { isOpen: true, keepChildrenMounted: true },
          h('p', null, 'Body'),
        ),
      deliberate: [],
    },
    () => (
      <Collapse isOpen={constant(true)} keepChildrenMounted>
        <p>{constant('Body')}</p>
      </Collapse>
    ),
  ],
  [
    'Collapse, closed, its children kept',
    {
      element: () =>
        h(
          Blueprint.Collapse,
          { isOpen: false, keepChildrenMounted: true },
          h('p', null, 'Body'),
        ),
      deliberate: [],
    },
    () => (
      <Collapse isOpen={constant(false)} keepChildrenMounted>
        <p>{constant('Body')}</p>
      </Collapse>
    ),
  ],
  [
    'Collapse, closed',
    {
      element: () =>
        h(Blueprint.Collapse, { isOpen: false }, h('p', null, 'Body')),
      deliberate: [],
    },
    () => (
      <Collapse isOpen={constant(false)}>
        <p>{constant('Body')}</p>
      </Collapse>
    ),
  ],
  [
    'ButtonGroup',
    {
      element: () =>
        h(Blueprint.ButtonGroup, {
          variant: 'minimal',
          fill: true,
          children: [
            h(Blueprint.Button, { key: 'a', text: 'A' }),
            h(Blueprint.Button, { key: 'b', text: 'B' }),
          ],
        }),
      deliberate: [],
    },
    () => (
      <ButtonGroup fill minimal>
        <Button text={constant('A')} />
        <Button text={constant('B')} />
      </ButtonGroup>
    ),
  ],
  [
    'Callout',
    {
      element: () =>
        h(Blueprint.Callout, { intent: 'primary', title: 'T' }, 'x'),
      deliberate: [],
    },
    () => (
      <Callout intent={'primary'} title={constant('T')}>
        {constant('x')}
      </Callout>
    ),
  ],
  [
    'Callout, compact, with no title',
    {
      element: () =>
        h(Blueprint.Callout, { intent: 'danger', compact: true }, 'x'),
      deliberate: [],
    },
    () => (
      <Callout compact intent={'danger'}>
        {constant('x')}
      </Callout>
    ),
  ],
  [
    'Card',
    {
      element: () => h(Blueprint.Card, { elevation: 2, compact: true }, 'x'),
      deliberate: [],
    },
    () => (
      <Card compact elevation={2}>
        {constant('x')}
      </Card>
    ),
  ],
  [
    'Checkbox',
    {
      element: () =>
        h(Blueprint.Checkbox, {
          checked: true,
          label: 'L',
          inline: true,
          disabled: true,
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <Checkbox
        checked={constant(true)}
        disabled={constant(true)}
        inline
        label={constant('L')}
        onChange={ignore}
      />
    ),
  ],
  [
    'Radio',
    {
      element: () =>
        h(Blueprint.Radio, {
          checked: true,
          label: 'L',
          value: 'a',
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <Radio
        checked={constant(true)}
        label={constant('L')}
        value={'a'}
        onChange={ignore}
      />
    ),
  ],
  [
    'RadioGroup',
    {
      element: () =>
        h(Blueprint.RadioGroup, {
          label: 'G',
          inline: true,
          options: [{ value: 'a' }, { value: 'b', disabled: true }],
          selectedValue: 'a',
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <RadioGroup
        inline
        label={constant('G')}
        options={[{ value: 'a' }, { value: 'b', disabled: true }]}
        value={constant('a')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'Menu',
    {
      element: () =>
        h(
          Blueprint.Menu,
          null,
          h(Blueprint.MenuItem, { text: 'Rename', icon: 'edit' }),
          h(Blueprint.MenuItem, {
            text: 'Delete',
            intent: 'danger',
            label: 'Del',
          }),
          h(Blueprint.MenuItem, { text: 'Archived', disabled: true }),
          h(
            Blueprint.MenuItem,
            { text: 'Account settings' },
            h(Blueprint.MenuItem, { text: 'Change the name' }),
          ),
        ),
      deliberate: [],
    },
    () => (
      <Menu>
        <MenuItem icon={'edit'} text={constant('Rename')} />
        <MenuItem
          intent={'danger'}
          label={constant('Del')}
          text={constant('Delete')}
        />
        <MenuItem disabled={true} text={constant('Archived')} />
        <MenuItem text={constant('Account settings')}>
          <MenuItem text={constant('Change the name')} />
        </MenuItem>
      </Menu>
    ),
  ],
  [
    'Menu, small, its text cut short',
    {
      element: () =>
        h(
          'div',
          { style: { width: '120px' } },
          h(
            Blueprint.Menu,
            { size: 'small' },
            h(Blueprint.MenuItem, {
              text: 'A name too long to be drawn whole',
            }),
          ),
        ),
      deliberate: [],
    },
    () => (
      <div style={{ width: constant('120px') }}>
        <Menu size={'small'}>
          <MenuItem text={constant('A name too long to be drawn whole')} />
        </Menu>
      </div>
    ),
  ],
  [
    'Spinner',
    { element: () => h(Blueprint.Spinner), deliberate: [] },
    () => <Spinner />,
  ],
  [
    'Spinner, small, with an intent',
    {
      element: () =>
        h(Blueprint.Spinner, {
          size: Blueprint.SpinnerSize.SMALL,
          intent: 'primary',
        }),
      deliberate: [],
    },
    () => <Spinner intent={'primary'} size={SpinnerSize.SMALL} />,
  ],
  [
    'NumericInputView',
    {
      element: () =>
        h(Blueprint.NumericInput, {
          value: 3,
          min: 0,
          max: 10,
          onValueChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <NumericInputView
        aria-valuenow={constant(3)}
        max={constant(10)}
        min={constant(0)}
        value={constant('3')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'NumericInput',
    {
      element: () =>
        h(Blueprint.NumericInput, {
          value: 3,
          intent: 'primary',
          fill: true,
          onValueChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <NumericInput
        decode={Number}
        encode={String}
        fill
        intent={'primary'}
        normalize={(n) => n}
        value={constant(3)}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'NumericInput at its upper bound',
    {
      element: () =>
        h(Blueprint.NumericInput, {
          value: 10,
          min: 0,
          max: 10,
          onValueChange: ignore,
        }),
      deliberate: [disabledButtonTabIndex],
    },
    () => (
      <NumericInput
        decode={Number}
        encode={String}
        max={constant(10)}
        min={constant(0)}
        normalize={(n) => n}
        value={constant(10)}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'NumericInput at its lower bound',
    {
      element: () =>
        h(Blueprint.NumericInput, {
          value: 0,
          min: 0,
          max: 10,
          onValueChange: ignore,
        }),
      deliberate: [disabledButtonTabIndex],
    },
    () => (
      <NumericInput
        decode={Number}
        encode={String}
        max={constant(10)}
        min={constant(0)}
        normalize={(n) => n}
        value={constant(0)}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'NumericInput disabled',
    {
      element: () =>
        h(Blueprint.NumericInput, {
          value: 5,
          min: 0,
          max: 10,
          disabled: true,
          onValueChange: ignore,
        }),
      deliberate: [disabledButtonTabIndex],
    },
    () => (
      <NumericInput
        decode={Number}
        disabled={constant(true)}
        encode={String}
        max={constant(10)}
        min={constant(0)}
        normalize={(n) => n}
        value={constant(5)}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'InputGroup inside a Label',
    {
      element: () =>
        h(
          Blueprint.Label,
          null,
          'L',
          h(Blueprint.InputGroup, {
            value: 'x',
            intent: 'danger',
            onChange: ignore,
          }),
        ),
      deliberate: [],
    },
    () => (
      <Label text={constant('L')}>
        <InputGroup intent={'danger'} value={constant('x')} />
      </Label>
    ),
  ],
  [
    'HtmlSelect',
    {
      element: () =>
        h(
          Blueprint.HTMLSelect,
          { value: 'a', minimal: true, fill: true, onChange: ignore },
          h('option', { value: 'a' }, 'a'),
        ),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <HtmlSelect fill minimal value={constant('a')} onChange={ignore}>
        <option value={constant('a')}>{constant('a')}</option>
      </HtmlSelect>
    ),
  ],
  [
    'HtmlTable',
    {
      element: () =>
        h(
          Blueprint.HTMLTable,
          { striped: true, bordered: true, compact: true, interactive: true },
          h('tbody'),
        ),
      deliberate: [],
    },
    () => (
      <HtmlTable bordered compact interactive striped>
        <tbody />
      </HtmlTable>
    ),
  ],
  [
    'FileInput',
    {
      element: () =>
        h(Blueprint.FileInput, {
          onInputChange: ignore,
          text: 'Choose',
          fill: true,
        }),
      deliberate: [],
    },
    () => <FileInput fill text={constant('Choose')} onInputChange={ignore} />,
  ],
  [
    'Icon',
    { element: () => h(Blueprint.Icon, { icon: 'cog' }), deliberate: [] },
    () => <Icon icon={'cog'} />,
  ],
  [
    'Icon, large',
    {
      element: () =>
        h(Blueprint.Icon, {
          icon: 'eye-open',
          size: Blueprint.IconSize.LARGE,
        }),
      deliberate: [],
    },
    () => <Icon icon={'eye-open'} size={20} />,
  ],
  [
    'SegmentedControl',
    {
      element: () =>
        h(Blueprint.SegmentedControl, {
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ],
          value: 'a',
          onValueChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <SegmentedControl
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
        value={constant('a')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'SegmentedControl with none chosen',
    {
      element: () =>
        h(Blueprint.SegmentedControl, {
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ],
          value: 'z',
          onValueChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <SegmentedControl
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
        value={constant('z')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'SegmentedControl with none chosen and the first disabled',
    {
      element: () =>
        h(Blueprint.SegmentedControl, {
          options: [
            { value: 'a', label: 'A', disabled: true },
            { value: 'b', label: 'B' },
          ],
          value: 'z',
          onValueChange: ignore,
        }),
      deliberate: [fallbackTabStop],
    },
    () => (
      <SegmentedControl
        options={[
          { value: 'a', label: 'A', disabled: true },
          { value: 'b', label: 'B' },
        ]}
        value={constant('z')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'SegmentedControl with the chosen option disabled',
    {
      element: () =>
        h(Blueprint.SegmentedControl, {
          options: [
            { value: 'a', label: 'A', disabled: true },
            { value: 'b', label: 'B' },
          ],
          value: 'a',
          onValueChange: ignore,
        }),
      deliberate: [fallbackTabStop],
    },
    () => (
      <SegmentedControl
        options={[
          { value: 'a', label: 'A', disabled: true },
          { value: 'b', label: 'B' },
        ]}
        value={constant('a')}
        onValueChange={ignore}
      />
    ),
  ],
  [
    'Tabs',
    {
      // Without the animated indicator, and with the chosen panel alone in the
      // document, as this library draws them: the underline is drawn from
      // `aria-selected`.
      element: () =>
        h(
          Blueprint.Tabs,
          {
            id: 't',
            selectedTabId: 'a',
            animate: false,
            renderActiveTabPanelOnly: true,
            onChange: ignore,
          },
          h(Blueprint.Tab, { id: 'a', title: 'A', panel: h('div') }),
          h(Blueprint.Tab, { id: 'b', title: 'B', panel: h('div') }),
        ),
      deliberate: [],
    },
    () => (
      <Tabs
        id={'t'}
        selectedTabId={constant('a')}
        tabs={[
          { id: 'a', title: 'A', panel: <div /> },
          { id: 'b', title: 'B', panel: <div /> },
        ]}
        onChange={ignore}
      />
    ),
  ],
  [
    'Tabs with none chosen',
    {
      element: () =>
        h(
          Blueprint.Tabs,
          {
            id: 'u',
            selectedTabId: 'z',
            animate: false,
            renderActiveTabPanelOnly: true,
            onChange: ignore,
          },
          h(Blueprint.Tab, { id: 'a', title: 'A', panel: h('div') }),
        ),
      deliberate: [fallbackTabStop],
    },
    () => (
      <Tabs
        id={'u'}
        selectedTabId={constant('z')}
        tabs={[{ id: 'a', title: 'A', panel: <div /> }]}
        onChange={ignore}
      />
    ),
  ],
  [
    'Tabs with no panels',
    {
      // Titles alone, as in a navbar: the panels are drawn elsewhere.
      element: () =>
        h(
          Blueprint.Tabs,
          {
            id: 'n',
            selectedTabId: 'a',
            animate: false,
            onChange: ignore,
          },
          h(Blueprint.Tab, { id: 'a', title: 'A' }),
          h(Blueprint.Tab, { id: 'b', title: 'B' }),
        ),
      deliberate: [noPanelControlled],
    },
    () => (
      <Tabs
        id={'n'}
        selectedTabId={constant('a')}
        tabs={[
          { id: 'a', title: 'A' },
          { id: 'b', title: 'B' },
        ]}
        onChange={ignore}
      />
    ),
  ],
  [
    'Navbar',
    {
      element: () =>
        h(
          Blueprint.Navbar,
          null,
          h(Blueprint.NavbarGroup, null, h('span')),
          h(Blueprint.NavbarGroup, { align: 'right' }, h('span')),
        ),
      deliberate: [],
    },
    () => (
      <Navbar>
        <NavbarGroup>
          <span />
        </NavbarGroup>
        <NavbarGroup align={'right'}>
          <span />
        </NavbarGroup>
      </Navbar>
    ),
  ],
  [
    'InputGroup with a left icon',
    {
      element: () =>
        h(Blueprint.InputGroup, {
          value: 'x',
          leftIcon: 'filter-list',
          placeholder: 'p',
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <InputGroup
        leftIcon={'filter-list'}
        placeholder={constant('p')}
        value={constant('x')}
      />
    ),
  ],
  [
    'Button with only the sort icon',
    {
      element: () =>
        h(Blueprint.Button, {
          icon: 'sort',
          variant: 'minimal',
          'aria-label': 'Sort',
        }),
      deliberate: [],
    },
    () => (
      <Button
        aria-label={constant('Sort')}
        icon={'sort'}
        variant={constant('minimal')}
      />
    ),
  ],
  [
    'TimePicker',
    {
      element: () =>
        h(BlueprintDatetime.TimePicker, {
          value: blueprintDate('2026-01-01T10:20'),
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => <TimePicker value={constant('10:20')} onChange={ignore} />,
  ],
  [
    'TimePicker with arrow buttons',
    {
      element: () =>
        h(BlueprintDatetime.TimePicker, {
          showArrowButtons: true,
          value: blueprintDate('2026-01-01T10:20'),
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <TimePicker
        showArrowButtons
        value={constant('10:20')}
        onChange={ignore}
      />
    ),
  ],
  [
    'DatePicker',
    {
      element: () =>
        // Blueprint's own heads, which `WEEKDAY_NAMES` is said to be.
        h(BlueprintDatetime.DatePicker, {
          value: blueprintDate('2026-10-15T00:00'),
          onChange: ignore,
        }),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <DatePicker
        value={constant('2026-10-15')}
        weekdayNames={WEEKDAY_NAMES}
        onChange={ignore}
      />
    ),
  ],
  ...(
    [
      ['a range', ['2026-10-10', '2026-10-20'], {}],
      ['only a start', ['2026-10-10', ''], {}],
      ['only an end', ['', '2026-10-20'], {}],
      ['a range across months', ['2026-09-27', '2026-10-03'], {}],
      [
        'a range within bounds',
        ['2026-10-12', '2026-10-14'],
        { minDate: '2026-10-05', maxDate: '2026-11-20' },
      ],
    ] as const satisfies readonly RangeCase[]
  ).map(([name, [start, end], bounds]: RangeCase): Case => [
    `DateRangePicker, one month, ${name}`,
    {
      element: () =>
        h(BlueprintDatetime.DateRangePicker, {
          value: [
            start === '' ? null : blueprintDate(`${start}T00:00`),
            end === '' ? null : blueprintDate(`${end}T00:00`),
          ],
          singleMonthOnly: true,
          shortcuts: false,
          ...blueprintBounds(bounds),
          dayPickerProps: {
            formatters: { formatWeekdayName: blueprintWeekdayName },
          },
          onChange: ignore,
        }),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <DateRangePicker
        {...bounds}
        value={constant([start, end] as const)}
        weekdayNames={WEEKDAY_NAMES}
        onChange={ignore}
      />
    ),
  ]),
  [
    'DatePicker with a time and the actions bar',
    {
      element: () =>
        h(BlueprintDatetime.DatePicker, {
          value: blueprintDate('2026-10-15T10:20'),
          timePrecision: 'minute',
          showActionsBar: true,
          dayPickerProps: {
            formatters: { formatWeekdayName: blueprintWeekdayName },
          },
          onChange: ignore,
        }),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <DatePicker
        showActionsBar
        timePrecision={'minute'}
        value={constant('2026-10-15T10:20')}
        weekdayNames={WEEKDAY_NAMES}
        onChange={ignore}
      />
    ),
  ],
  [
    'DatePicker with shortcuts, one picked and one out of range',
    {
      element: () =>
        h(BlueprintDatetime.DatePicker, {
          value: blueprintDate('2026-10-15T23:59'),
          timePrecision: 'minute',
          minDate: blueprintDate('2026-01-01T00:00'),
          maxDate: blueprintDate('2026-12-31T00:00'),
          shortcuts: shortcutCases.map(({ label, value }) => ({
            label,
            date: blueprintDate(value),
            includeTime: true,
          })),
          selectedShortcutIndex: 1,
          dayPickerProps: {
            formatters: { formatWeekdayName: blueprintWeekdayName },
          },
          onChange: ignore,
        }),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <DatePicker
        maxDate={'2026-12-31'}
        minDate={'2026-01-01'}
        selectedShortcutIndex={constant(1)}
        shortcuts={shortcutCases.map(({ label, value }) => ({
          label,
          value,
          includeTime: true,
        }))}
        timePrecision={'minute'}
        value={constant('2026-10-15T23:59')}
        weekdayNames={WEEKDAY_NAMES}
        onChange={ignore}
      />
    ),
  ],
  [
    'DateInput, closed',
    {
      element: () =>
        h(BlueprintDatetime.DateInput, {
          value: '2026-10-15',
          // As this library's DateInput shows a date by default.
          formatDate: (date: Date) =>
            formatDateText(
              {
                year: date.getFullYear(),
                month: date.getMonth() + 1,
                day: date.getDate(),
                hour: date.getHours(),
                minute: date.getMinutes(),
              },
              undefined,
            ),
          parseDate: blueprintDate,
          onChange: ignore,
        }),
      deliberate: [
        // Blueprint's popover marks its target as not disabled, which the
        // input's own `disabled` already says.
        (line) => line.replace('[aria-disabled=false]', ''),
        // Blueprint always gives the input a right element, for a timezone
        // select this library does not have, so its slot is there empty.
        (line) =>
          /^\s*span\.bp6-input-action$/u.test(line) ? undefined : line,
      ],
    },
    () => <DateInput value={constant('2026-10-15')} onChange={ignore} />,
  ],
  ...(
    [
      ['a range', ['2026-10-10', '2026-10-20'], {}],
      ['only a start', ['2026-10-10', ''], {}],
      ['an end before the start', ['2026-10-20', '2026-10-10'], {}],
      // A day out of range is drawn differently on purpose: Blueprint reads
      // "Out of range" where this library shows the date as an error, which
      // date-range.test.tsx compares. Here the bounds hold both days.
      [
        'within its bounds',
        ['2026-10-10', '2026-10-14'],
        { maxDate: '2026-10-15' },
      ],
      ['disabled and filling', ['', ''], { disabled: true, fill: true }],
    ] as const satisfies readonly RangeCase[]
  ).map(([name, [start, end], options]: RangeCase): Case => [
    `DateRangeInput, closed, ${name}`,
    {
      element: () =>
        h(BlueprintDatetime.DateRangeInput, {
          value: [
            start === '' ? null : blueprintDate(`${start}T00:00`),
            end === '' ? null : blueprintDate(`${end}T00:00`),
          ],
          singleMonthOnly: true,
          shortcuts: false,
          ...blueprintBounds(options),
          disabled: options.disabled ?? false,
          fill: options.fill ?? false,
          // As this library's DateRangeInput shows a day by default.
          formatDate: (date: Date) =>
            formatDateText(
              {
                year: date.getFullYear(),
                month: date.getMonth() + 1,
                day: date.getDate(),
                hour: 0,
                minute: 0,
              },
              undefined,
            ),
          parseDate: blueprintDate,
          onChange: ignore,
        }),
      deliberate: [
        // As for DateInput: the input's own `disabled` says it.
        (line) => line.replace(/\[aria-disabled=(?:false|true)\]/u, ''),
      ],
    },
    () => (
      <DateRangeInput
        {...(options.minDate === undefined ? {} : { minDate: options.minDate })}
        {...(options.maxDate === undefined ? {} : { maxDate: options.maxDate })}
        disabled={constant(options.disabled ?? false)}
        fill={options.fill ?? false}
        value={constant([start, end] as const)}
        onChange={ignore}
      />
    ),
  ]),
  [
    'Every icon',
    {
      element: () =>
        h(
          'div',
          null,
          allIcons.map((icon) => h(Blueprint.Icon, { key: icon, icon })),
        ),
      deliberate: [],
    },
    () => (
      <div>
        {allIcons.map((icon) => (
          <Icon icon={icon} />
        ))}
      </div>
    ),
  ],
  [
    'Every large icon',
    {
      element: () =>
        h(
          'div',
          null,
          allLargeIcons.map((icon) =>
            h(Blueprint.Icon, { key: icon, icon, size: 20 }),
          ),
        ),
      deliberate: [],
    },
    () => (
      <div>
        {allLargeIcons.map((icon) => (
          <Icon icon={icon} size={20} />
        ))}
      </div>
    ),
  ],
  [
    'Button, loading',
    {
      element: () =>
        h(Blueprint.Button, { text: 'Go', icon: 'cog', loading: true }),
      deliberate: [disabledButtonTabIndex],
    },
    () => (
      <Button icon={'cog'} loading={constant(true)} text={constant('Go')} />
    ),
  ],
  [
    'AnchorButton',
    {
      element: () =>
        h(Blueprint.AnchorButton, {
          href: '/x',
          icon: 'add',
          intent: 'primary',
          rel: 'noopener noreferrer',
          target: '_blank',
          text: 'New',
        }),
      deliberate: [],
    },
    () => (
      <AnchorButton
        href={constant('/x')}
        icon={'add'}
        intent={'primary'}
        rel={'noopener noreferrer'}
        target={'_blank'}
        text={constant('New')}
      />
    ),
  ],
  [
    'AnchorButton, minimal, with only an icon',
    {
      element: () =>
        h(Blueprint.AnchorButton, {
          href: '/help',
          icon: 'help',
          title: 'Help',
          variant: 'minimal',
        }),
      deliberate: [],
    },
    () => (
      <AnchorButton
        href={constant('/help')}
        icon={'help'}
        title={constant('Help')}
        variant={constant('minimal')}
      />
    ),
  ],
  [
    'AnchorButton, loading',
    {
      element: () =>
        h(Blueprint.AnchorButton, { href: '/x', loading: true, text: 'Open' }),
      deliberate: [
        // Blueprint passes `disabled` on to the `<a>`, which has no such
        // attribute; `aria-disabled` and `bp6-disabled` say it.
        (line) =>
          /^\s*a\./u.test(line) ? line.replace('[disabled=]', '') : line,
      ],
    },
    () => (
      <AnchorButton
        href={constant('/x')}
        loading={constant(true)}
        text={constant('Open')}
      />
    ),
  ],
  [
    'FormGroup',
    {
      element: () =>
        h(
          Blueprint.FormGroup,
          {
            label: 'Name',
            labelFor: 'form-group-name',
            labelInfo: '(required)',
            helperText: 'Enter a name.',
            intent: 'danger',
          },
          h(Blueprint.InputGroup, {
            id: 'form-group-name',
            intent: 'danger',
            value: '',
            onChange: ignore,
          }),
        ),
      deliberate: [],
    },
    () => (
      <FormGroup
        helperText={constant('Enter a name.')}
        intent={constant('danger')}
        label={constant('Name')}
        labelFor={'form-group-name'}
        labelInfo={constant('(required)')}
      >
        <InputGroup
          id={'form-group-name'}
          intent={'danger'}
          value={constant('')}
        />
      </FormGroup>
    ),
  ],
  [
    'FormGroup with no label or helper text',
    {
      element: () =>
        h(
          Blueprint.FormGroup,
          { helperText: '', label: '' },
          h(Blueprint.InputGroup, { value: 'x', onChange: ignore }),
        ),
      deliberate: [],
    },
    () => (
      <FormGroup helperText={constant('')} label={constant('')}>
        <InputGroup value={constant('x')} />
      </FormGroup>
    ),
  ],
  [
    'ControlGroup',
    {
      element: () =>
        h(
          Blueprint.ControlGroup,
          { fill: true },
          h(Blueprint.InputGroup, { value: 'x', onChange: ignore }),
          h(Blueprint.Button, { icon: 'plus' }),
        ),
      deliberate: [],
    },
    () => (
      <ControlGroup fill={true}>
        <InputGroup value={constant('x')} />
        <Button icon={'plus'} />
      </ControlGroup>
    ),
  ],
  [
    'InputGroup with a right element',
    {
      element: () =>
        h(Blueprint.InputGroup, {
          value:
            'someone.with.an.address.long.enough.to.run.under.the.button@example.com',
          intent: 'primary',
          onChange: ignore,
          // Wider than the 30px Blueprint's style sheets pad by, so that only
          // the padding measured from it keeps the text clear of it.
          rightElement: h(Blueprint.Button, {
            icon: 'cross',
            text: 'Clear',
            variant: 'minimal',
          }),
        }),
      deliberate: [],
    },
    () => (
      <InputGroup
        intent={'primary'}
        rightElement={
          <Button
            icon={'cross'}
            text={constant('Clear')}
            variant={constant('minimal')}
          />
        }
        value={constant(
          'someone.with.an.address.long.enough.to.run.under.the.button@example.com',
        )}
      />
    ),
  ],
  [
    'TextArea, filling and fitting its text',
    {
      element: () =>
        h(Blueprint.TextArea, {
          autoResize: true,
          fill: true,
          value: 'one\ntwo\nthree\nfour',
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <TextArea
        autoResize={true}
        fill={true}
        value={constant('one\ntwo\nthree\nfour')}
      />
    ),
  ],
  [
    'TextArea with an intent and a placeholder',
    {
      element: () =>
        h(Blueprint.TextArea, {
          intent: 'primary',
          placeholder: 'Comments',
          value: '',
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <TextArea
        intent={constant('primary')}
        placeholder={constant('Comments')}
        value={constant('')}
      />
    ),
  ],
  [
    'Switch',
    {
      element: () =>
        h(Blueprint.Switch, {
          label: 'Notify me',
          checked: true,
          inline: true,
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <Switch
        checked={constant(true)}
        inline={true}
        label={constant('Notify me')}
        onChange={ignore}
      />
    ),
  ],
  [
    'Switch with no label, off',
    {
      element: () =>
        h(Blueprint.Switch, {
          'aria-label': 'Required',
          checked: false,
          onChange: ignore,
        }),
      deliberate: [],
    },
    () => (
      <Switch
        aria-label={constant('Required')}
        checked={constant(false)}
        onChange={ignore}
      />
    ),
  ],
  [
    'NonIdealState',
    {
      element: () =>
        h(Blueprint.NonIdealState, {
          icon: 'search',
          title: 'Not found',
          action: h(Blueprint.Button, { text: 'Back' }),
        }),
      deliberate: [],
    },
    () => (
      <NonIdealState
        action={<Button text={constant('Back')} />}
        icon={'search'}
        title={constant('Not found')}
      />
    ),
  ],
  [
    'NonIdealState with a description',
    {
      element: () =>
        h(Blueprint.NonIdealState, {
          icon: 'error',
          title: 'Something went wrong',
          description: h('div', null, 'Reload the page.'),
        }),
      deliberate: [],
    },
    () => (
      <NonIdealState
        description={<div>{constant('Reload the page.')}</div>}
        icon={'error'}
        title={constant('Something went wrong')}
      />
    ),
  ],
  [
    'Text, cut short',
    {
      element: () =>
        h(
          'div',
          { style: { width: '120px' } },
          h(Blueprint.Text, { ellipsize: true }, 'A line far too long to fit'),
        ),
      deliberate: [],
    },
    () => (
      <div style={{ width: constant('120px') }}>
        <BpText ellipsize={true}>
          {constant('A line far too long to fit')}
        </BpText>
      </div>
    ),
  ],
  [
    'Text as a span, with a title',
    {
      element: () =>
        h(Blueprint.Text, { tagName: 'span', title: 'All of it' }, 'Some'),
      deliberate: [],
    },
    () => (
      <BpText tagName={'span'} title={constant('All of it')}>
        {constant('Some')}
      </BpText>
    ),
  ],
  [
    'Tag with icons, removable',
    {
      element: () =>
        h(
          Blueprint.Tag,
          {
            intent: 'primary',
            icon: 'user',
            endIcon: 'tick',
            onRemove: ignore,
          },
          'Alice',
        ),
      deliberate: [],
    },
    () => (
      <Tag endIcon={'tick'} icon={'user'} intent={'primary'} onRemove={ignore}>
        {constant('Alice')}
      </Tag>
    ),
  ],
  [
    'Tag, minimal, round, large and removable',
    {
      element: () =>
        h(
          Blueprint.Tag,
          {
            intent: 'success',
            minimal: true,
            round: true,
            size: 'large',
            onRemove: ignore,
          },
          'Done',
        ),
      deliberate: [],
    },
    () => (
      <Tag
        intent={'success'}
        minimal={true}
        round={true}
        size={'large'}
        onRemove={ignore}
      >
        {constant('Done')}
      </Tag>
    ),
  ],
  [
    'Tag, filling and multiline',
    {
      element: () =>
        h(Blueprint.Tag, { fill: true, multiline: true }, 'Wraps as it must'),
      deliberate: [],
    },
    () => (
      <Tag fill={true} multiline={true}>
        {constant('Wraps as it must')}
      </Tag>
    ),
  ],
  [
    'TagInput with tags',
    {
      element: () =>
        h(Blueprint.TagInput, {
          values: ['Apples', 'Pears'],
          leftIcon: 'filter-list',
          placeholder: 'Add a fruit',
          tagProps: (_value, index) =>
            index === 0 ? { intent: 'warning', minimal: true } : {},
          onRemove: ignore,
          rightElement: h(Blueprint.Button, {
            icon: 'cross',
            variant: 'minimal',
          }),
        }),
      deliberate: [],
    },
    () => (
      <TagInput
        leftIcon={'filter-list'}
        placeholder={'Add a fruit'}
        rightElement={<Button icon={'cross'} variant={constant('minimal')} />}
        values={constant([
          { value: 'Apples', intent: 'warning', minimal: true },
          { value: 'Pears' },
        ])}
        onRemove={ignore}
      />
    ),
  ],
  [
    'TagInput, empty, with its placeholder',
    {
      element: () =>
        h(Blueprint.TagInput, { values: [], placeholder: 'Add a fruit' }),
      deliberate: [],
    },
    () => <TagInput placeholder={'Add a fruit'} values={constant([])} />,
  ],
  [
    'TagInput, disabled and filling',
    {
      element: () =>
        h(Blueprint.TagInput, {
          values: ['Apples'],
          disabled: true,
          fill: true,
          intent: 'danger',
        }),
      deliberate: [],
    },
    () => (
      <TagInput
        disabled={constant(true)}
        fill={true}
        intent={'danger'}
        values={constant([{ value: 'Apples' }])}
      />
    ),
  ],
  [
    'RangeSlider',
    {
      element: () =>
        h(Blueprint.RangeSlider, { value: [3, 7], onChange: ignore }),
      deliberate: [],
    },
    () => <RangeSlider value={constant([3, 7] as const)} onChange={ignore} />,
  ],
  [
    'RangeSlider with half steps, labelled every 2.5',
    {
      element: () =>
        h(Blueprint.RangeSlider, {
          value: [-2.5, 4],
          min: -5,
          max: 5,
          stepSize: 0.5,
          labelStepSize: 2.5,
          intent: 'success',
        }),
      deliberate: [],
    },
    () => (
      <RangeSlider
        intent={'success'}
        labelStepSize={2.5}
        max={5}
        min={-5}
        stepSize={0.5}
        value={constant([-2.5, 4] as const)}
      />
    ),
  ],
  [
    'RangeSlider, disabled, unlabelled, with no track fill',
    {
      element: () =>
        h(Blueprint.RangeSlider, {
          value: [0, 10],
          disabled: true,
          labelRenderer: false,
          showTrackFill: false,
        }),
      deliberate: [],
    },
    () => (
      <RangeSlider
        disabled={constant(true)}
        labelRenderer={false}
        showTrackFill={false}
        value={constant([0, 10] as const)}
      />
    ),
  ],
  [
    'RangeSlider with a step written with an exponent',
    {
      element: () =>
        h(Blueprint.RangeSlider, {
          value: [2e-7, 5e-7],
          max: 1e-6,
          stepSize: 1e-7,
          labelStepSize: 5e-7,
        }),
      deliberate: [],
    },
    () => (
      <RangeSlider
        labelStepSize={5e-7}
        max={1e-6}
        stepSize={1e-7}
        value={constant([2e-7, 5e-7] as const)}
      />
    ),
  ],
  [
    'RangeSlider with its own labels',
    {
      element: () =>
        h(Blueprint.RangeSlider, {
          value: [20, 60],
          max: 100,
          labelValues: [0, 50, 100],
          labelRenderer: (value, options) =>
            options?.isHandleTooltip === true
              ? `${value.toString()}%`
              : value.toString(),
        }),
      deliberate: [],
    },
    () => (
      <RangeSlider
        labelRenderer={(value, { isHandleTooltip }) =>
          isHandleTooltip ? `${value.toString()}%` : value.toString()
        }
        labelValues={[0, 50, 100]}
        max={100}
        value={constant([20, 60] as const)}
      />
    ),
  ],
  [
    'ButtonGroup, vertical',
    {
      element: () =>
        h(Blueprint.ButtonGroup, {
          vertical: true,
          children: [
            h(Blueprint.Button, { key: 'a', icon: 'chevron-up' }),
            h(Blueprint.Button, { key: 'b', icon: 'chevron-down' }),
          ],
        }),
      deliberate: [],
    },
    () => (
      <ButtonGroup vertical>
        <Button icon={'chevron-up'} />
        <Button icon={'chevron-down'} />
      </ButtonGroup>
    ),
  ],
  [
    'Icon, small, with an intent and a colour',
    {
      element: () =>
        h(Blueprint.Icon, {
          icon: 'comment',
          size: 12,
          intent: 'primary',
          color: '#5c7080',
        }),
      deliberate: [],
    },
    () => (
      <Icon color={'#5c7080'} icon={'comment'} intent={'primary'} size={12} />
    ),
  ],
  [
    'Icon at 28px',
    {
      element: () => h(Blueprint.Icon, { icon: 'timeline-events', size: 28 }),
      deliberate: [],
    },
    () => <Icon icon={'timeline-events'} size={28} />,
  ],
  [
    'Button with an element for its icon',
    {
      element: () =>
        h(Blueprint.Button, {
          icon: h('svg', { width: 16, height: 16 }),
          text: 'Go',
        }),
      deliberate: [],
    },
    () => (
      <Button
        iconElement={<svg height={constant(16)} width={constant(16)} />}
        text={constant('Go')}
      />
    ),
  ],
  [
    'AnchorButton with an element for its icon',
    {
      element: () =>
        h(Blueprint.AnchorButton, {
          href: 'https://example.com/',
          icon: h('svg', { width: 16, height: 16 }),
          variant: 'minimal',
        }),
      deliberate: [],
    },
    () => (
      <AnchorButton
        href={constant('https://example.com/')}
        iconElement={<svg height={constant(16)} width={constant(16)} />}
        variant={constant('minimal')}
      />
    ),
  ],
  [
    'DatePicker with the year menu first',
    {
      element: () =>
        h(BlueprintDatetime.DatePicker, {
          value: blueprintDate('2026-10-15T00:00'),
          reverseMonthAndYearMenus: true,
          dayPickerProps: {
            formatters: { formatWeekdayName: blueprintWeekdayName },
          },
          onChange: ignore,
        }),
      deliberate: [htmlSelectWrapper],
    },
    () => (
      <DatePicker
        reverseMonthAndYearMenus
        value={constant('2026-10-15')}
        weekdayNames={WEEKDAY_NAMES}
        onChange={ignore}
      />
    ),
  ],
  [
    'TextArea with a length limit',
    {
      element: () =>
        h(Blueprint.TextArea, { maxLength: 500, value: '', onChange: ignore }),
      deliberate: [],
    },
    () => <TextArea maxLength={500} value={constant('')} />,
  ],
] as const;
