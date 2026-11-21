import {
  createEventEmitter,
  createOwner,
  createState,
  debounce,
  derive,
  dropInitialValue,
  filter,
  map,
  merge,
  throttle,
  withCurrentValueFrom,
  withInitialValue,
  type InitializedObservable,
} from 'synstate';
import { Result, isNotUndefined, unknownToString } from 'ts-data-forge';
import type { Api } from '../../api/index.mjs';
import { createReducerWithActions } from '../../utils/index.mjs';

export type AnswersDeps = Readonly<{
  fetchAnswers: Api['answers']['fetchList'];
  /** The event the page shows; its answers are read again whenever this changes. */
  eventId$: InitializedObservable<string | undefined>;
  /** Asked for with the answers when the refresh button is pressed. */
  fetchEventSchedule: () => void;
  /** How long a requested read keeps the next requested one from going out. */
  throttleMs: number;
}>;

export type AnswersResult =
  | Result<readonly Answer[], Readonly<{ type: 'others'; message: string }>>
  | undefined;

export type AnswersFetcher = Readonly<{
  answers$: InitializedObservable<readonly Answer[] | undefined>;
  result$: InitializedObservable<AnswersResult>;
  /**
   * Whether a read has yet to come back, the refresh button's or another; none
   * once the store stops.
   */
  refreshButtonIsLoading$: InitializedObservable<boolean>;
  /** Disabled for `throttleMs` after each read the button can ask for. */
  refreshButtonIsDisabled$: InitializedObservable<boolean>;
  /** Reads the answers again, unless a read was requested within `throttleMs`. */
  fetchAnswers: () => void;
  /**
   * For the refetch after this client has written an answer. Not throttled, for
   * the reason `refetchEventScheduleAfterWrite` gives.
   */
  refetchAnswersAfterWrite: () => void;
  refreshAnswers: () => void;
  /** Starts reading, with the first read; returns what stops it. */
  start: () => () => void;
}>;

/** The answers to the event the page shows, as the database last answered. */
export const createAnswersStore = (deps: AnswersDeps): AnswersFetcher => {
  const [fetchAnswers$, fetchAnswers] = createEventEmitter();

  const [refetchAnswersAfterWrite$, refetchAnswersAfterWrite] =
    createEventEmitter();

  const fetchAnswersThrottled$ = fetchAnswers$.pipe(throttle(deps.throttleMs));

  // The last read, with the event it was for.
  const [lastRead$, setLastRead] = createState<
    | Readonly<{ eventId: string; result: NonNullable<AnswersResult> }>
    | undefined
  >(undefined);

  // Derived, not written on navigation: a read counts only while the page names
  // the event it was for, so another event's page never shows its answers.
  const result$: InitializedObservable<AnswersResult> = derive(
    [lastRead$, deps.eventId$],
    (lastRead, eventId) =>
      lastRead !== undefined && lastRead.eventId === eventId
        ? lastRead.result
        : undefined,
  );

  // Read on request (the first is made in `start`), and again whenever the page
  // moves to another event.
  const fetchAnswersStarted$ = merge([
    fetchAnswersThrottled$,
    refetchAnswersAfterWrite$,
    // The event it shows at the start is read by the first request.
    deps.eventId$.pipe(dropInitialValue()),
  ])
    .pipe(withCurrentValueFrom(deps.eventId$))
    // Every request is a read, even one for the event already read.
    .pipe(map(([_, eventId]) => eventId, { equals: () => false }))
    .pipe(filter(isNotUndefined));

  const [refreshButtonIsLoading$, setRefreshButtonIsLoading] =
    createReducerWithActions(
      (_: boolean, isLoading: boolean) => isLoading,
      false,
      [
        fetchAnswersStarted$.pipe(map(() => true, { equals: () => false })),
        lastRead$.pipe(map(() => false, { equals: () => false })),
      ],
    );

  /** Disabled for `throttleMs` after each read the button can ask for. */
  const refreshButtonIsDisabled$ = merge([
    fetchAnswersThrottled$.pipe(map(() => true, { equals: () => false })),
    fetchAnswersThrottled$
      .pipe(debounce(deps.throttleMs))
      .pipe(map(() => false, { equals: () => false })),
  ]).pipe(withInitialValue(false));

  // The read it starts, if one goes out, is what shows the button loading.
  const refreshAnswers = (): void => {
    deps.fetchEventSchedule();

    fetchAnswers();
  };

  const answers$: InitializedObservable<readonly Answer[] | undefined> =
    result$.pipe(
      map((result) =>
        result !== undefined && Result.isOk(result) ? result.value : undefined,
      ),
    );

  const start = (): (() => void) => {
    const mut_run = {
      stopped: false,
      /** The request made last, the only one whose answer is taken. */
      latest: 0,
    };

    // Every node and subscription `start` makes belongs to one owner, so that
    // stopping disposes them all, the `dropInitialValue` before the first
    // subscription included.
    const owner = createOwner();

    owner.run(() => {
      // A request made before this start was answered then.
      fetchAnswersStarted$.pipe(dropInitialValue()).subscribe((eventId) => {
        mut_run.latest += 1;

        const request = mut_run.latest;

        deps
          .fetchAnswers(eventId)
          .then((result) => {
            // A read still out when the store stops is dropped, and so is one a
            // later request has replaced.
            if (mut_run.stopped || request !== mut_run.latest) {
              return;
            }

            setLastRead({ eventId, result });
          })
          .catch((error: unknown) => {
            // The read threw, or a subscriber did while its answer was taken:
            // logged, and taken as a failed read rather than loading forever.
            console.error('answersResult', error);

            if (mut_run.stopped || request !== mut_run.latest) {
              return;
            }

            setLastRead({
              eventId,
              result: Result.err({
                type: 'others',
                message: unknownToString(error),
              }),
            });
          });
      });

      result$.subscribe((e) => {
        if (e !== undefined && Result.isErr(e)) {
          // TODO: use toast
          console.error('answersResult', e.value);
        }
      });
    });

    // The first read, asked for as the page's own requests are, so that the
    // throttle drops the one the page makes as it mounts.
    fetchAnswers();

    return () => {
      mut_run.stopped = true;

      owner.dispose();

      // The answer to a read still out is dropped, so nothing else would.
      setRefreshButtonIsLoading(false);
    };
  };

  return {
    answers$,
    result$,
    refreshButtonIsLoading$,
    refreshButtonIsDisabled$,
    fetchAnswers,
    refetchAnswersAfterWrite,
    refreshAnswers,
    start,
  };
};
