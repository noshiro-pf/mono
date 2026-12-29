import { EventSchedule } from 'event-schedule-app-shared';
import { createState } from 'synstate';
import { asSafeUint, Optional, Result } from 'ts-data-forge';
import {
  createCreateEventScheduleStore,
  type CreateEventSchedule,
} from './create-event-schedule.mjs';
import type { EventScheduleSettingUser } from './event-schedule-setting-common.mjs';

describe(createCreateEventScheduleStore, () => {
  test('creates the event with the signed-in user as its author, and gives its link', async () => {
    const { store, calls } = setup();

    fillValidEvent(store);

    store.onCreateEventClick();

    await settle(10);

    // Notifications are off unless turned on, so no email is kept.
    assert.deepStrictEqual(calls, [
      'add event alice u1',
      'storage.save (reset)',
    ]);

    store.onClipboardButtonClick();

    assert.strictEqual(
      calls.at(-1),
      'clipboard https://example.com/event/new-id/',
    );
  });

  test('keeps the author’s email for the notifications when they are on', async () => {
    const { store, calls } = setup();

    fillValidEvent(store);

    store.commonStateHandlers.toggleNotificationSection();

    store.onCreateEventClick();

    await settle(10);

    assert.deepStrictEqual(calls, [
      'add event alice u1 with notifications',
      'setAuthorsEmail new-id alice@example.com',
      'storage.save (reset)',
    ]);
  });

  test.each([
    { name: 'signed out', signOutAfterTurningOn: false, user: 'signed out' },
    {
      name: 'with an email not verified',
      signOutAfterTurningOn: false,
      user: { ...alice, emailVerified: false },
    },
    {
      name: 'signed out after turning them on',
      signOutAfterTurningOn: true,
      user: alice,
    },
  ] as const)(
    'creates nothing with notifications on and no verified email, $name',
    async ({ user, signOutAfterTurningOn }) => {
      const { store, calls, setUser } = setup({ user });

      fillValidEvent(store);

      store.commonStateHandlers.toggleNotificationSection();

      if (signOutAfterTurningOn) {
        setUser(undefined);
      }

      assert.isFalse(
        Optional.unwrap(store.commonState$.getSnapshot())
          .eventScheduleValidationOk,
      );

      store.onCreateEventClick();

      await settle(10);

      assert.deepStrictEqual(calls, []);
    },
  );

  // #3416: the form was the day the tab loaded, however long it stayed open.
  test('a store entered on a later day starts on that day and counts as unchanged', () => {
    const { store } = onDay(new Date(2026, 10, 3, 9, 0), () => setup());

    onDay(new Date(2026, 10, 5, 9, 0), () => {
      store.enter();
    });

    const { datetimeRangeList } = Optional.unwrap(
      store.commonState$.getSnapshot(),
    );

    assert.deepStrictEqual(
      datetimeRangeList.map((d) => d.ymd),
      [{ year: 2026, month: 11, date: 5 }],
    );

    assert.isTrue(Optional.unwrap(store.hasNoChanges$.getSnapshot()));

    // Reset returns to the day the page was entered.
    store.commonStateHandlers.setTitle('changed');

    onDay(new Date(2026, 10, 6, 9, 0), () => {
      store.resetAllState();
    });

    assert.deepStrictEqual(
      Optional.unwrap(store.commonState$.getSnapshot()).datetimeRangeList.map(
        (d) => d.ymd,
      ),
      [{ year: 2026, month: 11, date: 5 }],
    );

    assert.isTrue(Optional.unwrap(store.hasNoChanges$.getSnapshot()));
  });

  test('creates nothing while the settings are not valid', async () => {
    const { store, calls } = setup();

    store.onCreateEventClick();

    await settle(10);

    assert.deepStrictEqual(calls, []);
  });

  test('says so when the event cannot be added', async () => {
    const { store, toasts } = setup({ addFails: true });

    fillValidEvent(store);

    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    store.onCreateEventClick();

    await settle(10);

    consoleError.mockRestore();

    assert.strictEqual(toasts.count, 1);

    // The dialog closes again rather than spinning with its buttons disabled.
    assert.isFalse(Optional.unwrap(store.isLoading$.getSnapshot()));

    assert.isFalse(
      Optional.unwrap(store.createResultDialogIsOpen$.getSnapshot()),
    );
  });

  test('gives the link of an event added whose notification email was refused, and warns', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    onTestFinished(() => {
      consoleError.mockRestore();
    });

    const { store, calls, toasts } = setup({ setAuthorsEmailFails: true });

    fillValidEvent(store);

    store.commonStateHandlers.toggleNotificationSection();

    store.onCreateEventClick();

    await settle(10);

    // The event exists: its link is shown and the draft cleared, so that it is
    // not created twice.
    assert.deepStrictEqual(calls, [
      'add event alice u1 with notifications',
      'setAuthorsEmail new-id alice@example.com',
      'storage.save (reset)',
    ]);

    assert.isTrue(
      Optional.unwrap(store.createResultDialogIsOpen$.getSnapshot()),
    );

    assert.strictEqual(
      Optional.unwrap(store.url$.getSnapshot()),
      'https://example.com/event/new-id/',
    );

    assert.isFalse(Optional.unwrap(store.isLoading$.getSnapshot()));

    assert.strictEqual(toasts.count, 1);
  });

  test('starts no second create while one is in progress', async () => {
    const { store, calls } = setup();

    fillValidEvent(store);

    store.onCreateEventClick();

    store.onCreateEventClick();

    await settle(10);

    assert.deepStrictEqual(calls, [
      'add event alice u1',
      'storage.save (reset)',
    ]);

    assert.isTrue(
      Optional.unwrap(store.createResultDialogIsOpen$.getSnapshot()),
    );

    store.closeCreateResultDialog();

    assert.isFalse(
      Optional.unwrap(store.createResultDialogIsOpen$.getSnapshot()),
    );
  });

  test('keeps the settings in storage once they stay still, from the second change after start', async () => {
    const { store, calls } = setup();

    store.commonStateHandlers.setTitle('before start');

    await settle(saveDelayMs * 5);

    store.start();

    store.commonStateHandlers.setTitle('first');

    await settle(saveDelayMs * 5);

    store.commonStateHandlers.setTitle('second');

    await settle(saveDelayMs * 5);

    // `skip(1)` drops the first settled change after start, as it did when the
    // subscription was made on import: only the second is saved.
    assert.deepStrictEqual(calls, ['storage.save second']);
  });

  test('restores the settings, without the dates up to today', () => {
    const { store } = setup({
      stored: EventSchedule.fill({
        title: 'stored',
        datetimeRangeList: [rawDayOf(30), rawDayOf(31)],
        notificationSettings: 'none',
      }),
    });

    store.restoreFromLocalStorage();

    const state = Optional.unwrap(store.commonState$.getSnapshot());

    assert.strictEqual(state.title, 'stored');

    assert.deepStrictEqual(
      state.datetimeRangeList.map((d) => d.ymd.date),
      [31],
    );
  });

  // The draft saved as an event is created is the empty form, whose one date is
  // the day it was built: the next visit restores no date from it.
  test('keeps the empty form’s date, today, when the draft has no date after today', () => {
    const today = new Date(2026, 9, 30, 12, 0);

    const { store } = onDay(today, () =>
      setup({
        stored: EventSchedule.fill({
          title: 'stored',
          datetimeRangeList: [rawDayOf(29), rawDayOf(30)],
          notificationSettings: 'none',
        }),
      }),
    );

    onDay(today, () => {
      store.enter();
    });

    const state = Optional.unwrap(store.commonState$.getSnapshot());

    assert.strictEqual(state.title, 'stored');

    assert.deepStrictEqual(
      state.datetimeRangeList.map((d) => d.ymd),
      [{ year: 2026, month: 10, date: 30 }],
    );
  });

  test('leaves the settings as they are, with a warning, when storage cannot be read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    onTestFinished(() => {
      warn.mockRestore();
    });

    const { store } = setup({ restoreFails: true });

    const before = Optional.unwrap(store.commonState$.getSnapshot());

    store.restoreFromLocalStorage();

    assert.strictEqual(
      Optional.unwrap(store.commonState$.getSnapshot()),
      before,
    );

    assert.deepStrictEqual(warn.mock.calls, [
      ['SecurityError: The operation is insecure.'],
    ]);
  });

  test('still gives the link, with a warning, when the draft cannot be cleared', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    onTestFinished(() => {
      warn.mockRestore();
    });

    const { store, calls, toasts } = setup({ saveFails: true });

    fillValidEvent(store);

    store.onCreateEventClick();

    await settle(10);

    store.onClipboardButtonClick();

    assert.strictEqual(
      calls.at(-1),
      'clipboard https://example.com/event/new-id/',
    );

    assert.strictEqual(toasts.count, 0);

    assert.deepStrictEqual(warn.mock.calls, [
      ['QuotaExceededError: The quota has been exceeded.'],
    ]);
  });
});

const saveDelayMs = 10;

const alice: EventScheduleSettingUser = {
  uid: 'u1',
  displayName: 'alice',
  email: 'alice@example.com',
  emailVerified: true,
} as const;

type Setup = Readonly<{
  store: CreateEventSchedule;
  calls: readonly string[];
  toasts: Readonly<{ count: number }>;
  setUser: (user: EventScheduleSettingUser | undefined) => void;
}>;

/** A toaster that only counts what it is asked to show. */
const fakeToaster = (onShow: () => number): Toaster =>
  ({
    show: () => `toast-${onShow()}`,
    dismiss: () => undefined,
    clear: () => undefined,
    getToasts: () => [],
    remove: () => undefined,
  }) as const;

const setup = (
  options?: Readonly<{
    addFails?: boolean;
    setAuthorsEmailFails?: boolean;
    stored?: EventSchedule;
    restoreFails?: boolean;
    saveFails?: boolean;
    /** The signed-in user, `alice` when omitted. */
    user?: EventScheduleSettingUser | 'signed out';
  }>,
): Setup => {
  const user =
    options?.user === 'signed out' ? undefined : (options?.user ?? alice);

  const [fireAuthUser$, setUser] = createState<
    EventScheduleSettingUser | undefined
  >(user);

  const mut_calls: string[] = [];

  const mut_toasts = { count: 0 };

  const store = createCreateEventScheduleStore({
    api: {
      event: {
        add: (ev) => {
          mut_calls.push(
            `add ${ev.title} ${ev.author.name} ${ev.author.id}${ev.notificationSettings === 'none' ? '' : ' with notifications'}`,
          );

          return Promise.resolve(
            options?.addFails === true
              ? Result.err('denied')
              : Result.ok('new-id'),
          );
        },
        setAuthorsEmail: (eventId, email) => {
          mut_calls.push(`setAuthorsEmail ${eventId} ${email}`);

          return Promise.resolve(
            options?.setAuthorsEmailFails === true
              ? Result.err('denied')
              : Result.ok(undefined),
          );
        },
      },
    },
    auth: {
      fireAuthUser$,
      getFireAuthUserSnapshot: () =>
        Optional.unwrap(fireAuthUser$.getSnapshot()),
    },
    storage: {
      restore: () =>
        options?.restoreFails === true
          ? Result.err('SecurityError: The operation is insecure.')
          : Result.ok(options?.stored),
      save: (ev) => {
        mut_calls.push(
          `storage.save ${ev.title === '' ? '(reset)' : ev.title}`,
        );

        return options?.saveFails === true
          ? Result.err('QuotaExceededError: The quota has been exceeded.')
          : Result.ok(undefined);
      },
    },
    writeToClipboard: (text) => {
      mut_calls.push(`clipboard ${text}`);

      return Promise.resolve();
    },
    router: {
      absoluteUrlOf: (href) => `https://example.com${href}`,
    },
    now: () => ({
      year: asSafeUint(2026),
      month: 10,
      date: 30,
      hours: 12,
      minutes: 0,
    }),
    saveDelayMs,
    toast: Promise.resolve(
      fakeToaster(() => {
        mut_toasts.count += 1;

        return mut_toasts.count;
      }),
    ),
  });

  return { store, calls: mut_calls, toasts: mut_toasts, setUser } as const;
};

/** A date of October 2026 as stored, before the codec reads it. */
const rawDayOf = (date: number): unknown =>
  ({
    ymd: { year: 2026, month: 10, date },
    timeRange: {
      start: { hours: 10, minutes: 0 },
      end: { hours: 12, minutes: 0 },
    },
  }) as const;

const fillValidEvent = (store: CreateEventSchedule): void => {
  store.commonStateHandlers.setTitle('event');

  store.commonStateHandlers.setDatetimeRangeList(
    EventSchedule.fill({ datetimeRangeList: [rawDayOf(31)] }).datetimeRangeList,
  );
};

const settle = async (ms: number): Promise<void> => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
};

/** Runs `fn` with the clock on `date`. */
const onDay = <R,>(date: Date, fn: () => R): R => {
  vi.useFakeTimers({ toFake: ['Date'] });

  try {
    vi.setSystemTime(date);

    return fn();
  } finally {
    vi.useRealTimers();
  }
};
