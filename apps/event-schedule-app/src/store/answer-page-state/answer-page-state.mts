import { Answer, UserId, UserName } from 'event-schedule-app-shared';
import {
  createBooleanState,
  createEventEmitter,
  createReducer,
  createState,
  createState as createStateBase,
  derive,
  filter,
  map,
  skipIfNoChange,
  withInitialValue,
  type InitializedObservable,
  type Observable as SynstateObservable,
} from 'synstate';
import {
  Arr,
  IMapMapped,
  ISetMapped,
  Optional,
  Result,
  fastDeepEqual,
  isNotUndefined,
  mapNullable,
  pipe,
} from 'ts-data-forge';
import { DateUtils } from 'ts-fortress-types';
import { defineMachine } from 'ts-fsm-forge';
import type { DeepReadonly, ReadonlyRecord, StrictPick } from 'ts-type-forge';
import type { Api } from '../../api/index.mjs';
import {
  datetimeRange2str,
  defaultIconPoint,
  dict,
  routes,
} from '../../constants/index.mjs';
import {
  answerSelectionReducer,
  datetimeRangeFromMapKey,
  datetimeRangeToMapKey,
  showSuccessToast,
  showToast,
  theNameIsAlreadyUsedFn,
  type AnswerSelectionReducerAction,
  type CalendarCurrentPageReducerState,
} from '../../functions/index.mjs';
import type { AnswerSelectionValue } from '../../types/index.mjs';
import { Obj } from '../../utils-ported/index.mjs';
import { createReducerWithActions } from '../../utils/index.mjs';
import type {
  AnswersFetcher,
  EventScheduleFetcher,
} from '../fetching-state/index.mjs';
import type { AppRouter } from '../router-store.mjs';

export type AnswerPageDeps = Readonly<{
  api: Readonly<{
    answers: StrictPick<Api['answers'], 'add' | 'delete' | 'update'>;
  }>;
  answers: StrictPick<AnswersFetcher, 'answers$' | 'refetchAnswersAfterWrite'>;
  auth: Readonly<{ getFireAuthUserSnapshot: () => SignedInUser | undefined }>;
  router: StrictPick<AppRouter, 'eventId$' | 'push'>;
  eventSchedule$: InitializedObservable<EventSchedule | undefined>;
  /**
   * Read again after a write the database refused, so that the page shows the
   * deadline when it was the reason.
   */
  eventSchedule: StrictPick<
    EventScheduleFetcher,
    'refetchEventScheduleAfterWrite'
  >;
  /** Where the page says that an answer was saved, or was not. */
  toast: Promise<Toaster>;
}>;

/**
 * The answer page: the answer being written, its sections and buttons, and
 * saving or deleting it through `deps.api`.
 */
export const createAnswerPageStore = (deps: AnswerPageDeps): AnswerPage => {
  /* states */

  const [selectedAnswerSavedState$, setSelectedAnswerSaved] = createStateBase<
    Answer | undefined
  >(undefined);

  const [
    alertOnAnswerClickIsOpen$,
    { setTrue: openAlertOnAnswerClick, setFalse: closeAlertOnAnswerClick },
  ] = createBooleanState(false);

  const [section$, dispatchSection, { getSnapshot: getSection }] =
    createReducer(sectionMachine.reducer, hidden);

  const answerBeingEditedSectionState$: InitializedObservable<SectionShown> =
    section$.pipe(map((sec) => (sec.type === 'saving' ? sec.shown : sec.type)));

  const submitButtonIsLoading$: InitializedObservable<boolean> = section$.pipe(
    map((sec) => sec.type === 'saving'),
  );

  const emptyAnswerSelection$: InitializedObservable<Answer> =
    deps.eventSchedule$
      .pipe(filter(isNotUndefined))
      .pipe(
        map((e) => ({
          ...Answer.defaultValue,
          selection: e.datetimeRangeList.map(
            (d) =>
              ({
                datetimeRange: d,
                iconId: 'none',
                point: defaultIconPoint.none,
                comment: '',
              }) as const,
          ),
        })),
      )
      .pipe(skipIfNoChange(fastDeepEqual))
      .pipe(withInitialValue(Answer.defaultValue));

  const [resetAnswerBeingEditedAction$, resetAnswerBeingEdited] =
    createEventEmitter();

  const [
    answerBeingEdited$,
    updateAnswerBeingEdited,
    { getSnapshot: getAnswerBeingEditedSnapshot },
  ] = createReducerWithActions(
    (answer: Answer, update: (prev: Answer) => Answer) => update(answer),
    Answer.defaultValue,
    [
      // Cleared to the event's empty answer by `resetAnswerBeingEdited`, and
      // again whenever the event changes after that.
      derive(
        [emptyAnswerSelection$, resetAnswerBeingEditedAction$],
        (emptyAnswer) => (_: Answer) => emptyAnswer,
      ),
    ],
  );

  const setAnswerBeingEdited = (answer: Answer): void => {
    updateAnswerBeingEdited(() => answer);
  };

  // 回答追加開始時にデフォルトで「回答を保護する」を有効にする
  const protectNewAnswer = (): void => {
    const user = deps.auth.getFireAuthUserSnapshot();

    updateAnswerBeingEdited((ans) => ({
      ...ans,
      user: { ...ans.user, id: mapNullable(user?.uid, UserId.cast) ?? null },
    }));
  };

  const [
    checkboxesState$,
    setCheckboxesState,
    {
      getSnapshot: getCheckboxesStateSnapshot,
      updateState: updateCheckboxesState,
      resetState: resetCheckboxesState,
    },
  ] = createState(
    ISetMapped.create<DatetimeRange, DatetimeRangeMapKey>(
      [],
      datetimeRangeToMapKey,
      datetimeRangeFromMapKey,
    ),
  );

  const [batchInputFieldIsOpen$, { toggle: toggleBatchInputField_ }] =
    createBooleanState(false);

  const toggleBatchInputField = (): void => {
    toggleBatchInputField_();

    resetCheckboxesState();
  };

  /* mapped values */

  const selectedAnswerUserName$ = selectedAnswerSavedState$.pipe(
    map((selectedAnswerSaved) => selectedAnswerSaved?.user.name),
  );

  const requiredParticipantsExist$: InitializedObservable<boolean> =
    deps.answers.answers$.pipe(
      map((answers) => answers?.some((a) => a.isRequiredParticipants) === true),
    );

  const selectedDates$: InitializedObservable<readonly YearMonthDate[]> =
    deps.eventSchedule$.pipe(
      map(
        (eventSchedule) =>
          eventSchedule?.datetimeRangeList.map((d) => d.ymd) ?? [],
      ),
    );

  const setYearMonth$: SynstateObservable<CalendarCurrentPageReducerState> =
    selectedDates$
      .pipe(
        map((selectedDates) =>
          Arr.isNonEmpty(selectedDates) ? selectedDates[0] : undefined,
        ),
      )
      .pipe(filter(isNotUndefined));

  const theNameIsAlreadyUsed$: InitializedObservable<boolean> = derive(
    [deps.answers.answers$, answerBeingEdited$, selectedAnswerUserName$],
    (answers, answerBeingEdited, selectedAnswerUserName) =>
      theNameIsAlreadyUsedFn(
        answerBeingEdited.user.name,
        answers ?? [],
        selectedAnswerUserName,
      ),
  );

  const userNameIsInvalid$: InitializedObservable<boolean> = derive(
    [answerBeingEdited$, theNameIsAlreadyUsed$],
    (answerBeingEdited, theNameIsAlreadyUsed) =>
      answerBeingEdited.user.name === '' || theNameIsAlreadyUsed,
  );

  const submitButtonIsDisabled$: InitializedObservable<boolean> = derive(
    [answerBeingEdited$, selectedAnswerSavedState$, userNameIsInvalid$],
    (answerBeingEdited, selectedAnswerSaved, userNameIsInvalid) =>
      userNameIsInvalid ||
      fastDeepEqual(selectedAnswerSaved, answerBeingEdited),
  );

  const answerSelectionMap$: InitializedObservable<
    IMapMapped<DatetimeRange, AnswerSelectionValue, DatetimeRangeMapKey>
  > = derive(
    [
      answerBeingEdited$,
      deps.eventSchedule$
        .pipe(filter(isNotUndefined))
        .pipe(map((s) => s.datetimeRangeList))
        .pipe(withInitialValue<readonly DatetimeRange[]>([])),
    ],
    ({ selection }, datetimeRangeList) => {
      const entries: DeepReadonly<[DatetimeRange, AnswerSelectionValue][]> =
        Arr.concat(
          datetimeRangeList.map((d) => [
            d,
            {
              iconId: 'none',
              point: defaultIconPoint.none,
              comment: '',
            } as const,
          ]),
          selection.map((s) => [s.datetimeRange, s]),
        );

      return IMapMapped.create<
        DatetimeRange,
        AnswerSelectionValue,
        DatetimeRangeMapKey
      >(entries, datetimeRangeToMapKey, datetimeRangeFromMapKey);
    },
  );

  /* callbacks */

  const clearAnswerBeingEditedFields = (): void => {
    resetAnswerBeingEdited();

    setSelectedAnswerSaved(undefined);
  };

  const onCancelEditingAnswer = (): void => {
    if (!sectionMachine.can(getSection(), 'cancel')) {
      return;
    }

    clearAnswerBeingEditedFields();

    dispatchSection({ type: 'cancel' });
  };

  /**
   * Saves through `write`, keeping the section as it is drawn with its button
   * spinning. A write that went through hides the section, clears what was
   * typed and says so. One the database refused (past the deadline, a name or
   * comment too long, an answer whose owner changed) brings the section back as
   * it was, with what was typed, says so, and reads the event again, so that a
   * deadline passed meanwhile shows. Nothing else is started on the section
   * meanwhile: the graph has only `saved` and `failed` from `saving`.
   */
  const save = async (
    action: SectionAction &
      Readonly<{ type: 'delete' | 'submit' | 'submitEmpty' }>,
    write: () => Promise<Result<unknown, unknown>>,
    messages: Readonly<{ success: string; error: string }>,
  ): Promise<void> => {
    if (!sectionMachine.can(getSection(), action.type)) {
      return;
    }

    dispatchSection(action);

    // `deps.api` returns every failure as an `Err` (`Result.fromPromise`), so
    // this settles, and `saved` or `failed` follows.
    const res = await write();

    if (Result.isErr(res)) {
      console.error(res.value);

      dispatchSection({ type: 'failed' });

      deps.eventSchedule.refetchEventScheduleAfterWrite();

      showToast({
        toast: deps.toast,
        message: messages.error,
        intent: 'danger',
      });

      return;
    }

    dispatchSection({ type: 'saved' });

    deps.answers.refetchAnswersAfterWrite();

    clearAnswerBeingEditedFields();

    showSuccessToast({
      toast: deps.toast,
      message: messages.success,
      after: res,
    });
  };

  const onUserNameChange = (userName: UserName): void => {
    updateAnswerBeingEdited((answerBeingEdited) =>
      Obj.setIn(answerBeingEdited, ['user', 'name'], userName),
    );
  };

  const onCommentChange = (comment: string): void => {
    updateAnswerBeingEdited((answerBeingEdited) => ({
      ...answerBeingEdited,
      comment,
    }));
  };

  const onWeightChange = (weight: Weight): void => {
    updateAnswerBeingEdited((answerBeingEdited) => ({
      ...answerBeingEdited,
      weight,
    }));
  };

  const toggleRequiredSection = (): void => {
    updateAnswerBeingEdited((answerBeingEdited) =>
      Obj.update(answerBeingEdited, 'isRequiredParticipants', (b) => !b),
    );
  };

  /* callbacks impl */

  /* @internal */
  const onAnswerClickImpl = (
    answer: Answer,
    user: SignedInUser | undefined,
  ): void => {
    // ログインユーザーの回答は本人のみ編集可能にする
    if (answer.user.id !== null && answer.user.id !== user?.uid) {
      openAlertOnAnswerClick();
    } else if (sectionMachine.can(getSection(), 'edit')) {
      dispatchSection({ type: 'edit' });

      setAnswerBeingEdited(answer);

      setSelectedAnswerSaved(answer);
    }
  };

  /* @internal */
  const onAddAnswerButtonClickImpl = (user: SignedInUser | undefined): void => {
    if (!sectionMachine.can(getSection(), 'add')) {
      return;
    }

    clearAnswerBeingEditedFields();

    dispatchSection({ type: 'add' });

    protectNewAnswer();

    // automatically set username with user.displayName
    updateAnswerBeingEdited((prev) =>
      Obj.setIn(prev, ['user', 'name'], UserName.cast(user?.displayName ?? '')),
    );
  };

  /* @internal */
  const onSubmitAnswerImpl = async (
    eventId: string | undefined,
    answerBeingEdited: Answer,
  ): Promise<void> => {
    if (eventId === undefined) {
      return;
    }

    const section = getSection();

    switch (section.type) {
      case 'creating':
        await save(
          { type: 'submit' },
          () =>
            deps.api.answers.add(eventId, {
              ...answerBeingEdited,
              createdAt: DateUtils.now(),
            }),
          {
            success:
              dict.answerPage.answerBeingEdited.submitButton
                .createAnswerResultMessage,
            error:
              dict.answerPage.answerBeingEdited.submitButton
                .createAnswerErrorMessage,
          },
        );

        break;

      case 'editing':
        await save(
          { type: 'submit' },
          () =>
            deps.api.answers.update(
              eventId,
              answerBeingEdited.id,
              answerBeingEdited,
            ),
          {
            success:
              dict.answerPage.answerBeingEdited.submitButton
                .updateAnswerResultMessage,
            error:
              dict.answerPage.answerBeingEdited.submitButton
                .updateAnswerErrorMessage,
          },
        );

        break;

      case 'hidden':
      case 'saving':
        break;
    }
  };

  /* @internal */
  const onSubmitEmptyAnswerImpl = async (
    eventId: string | undefined,
    fireAuthUser: SignedInUser | undefined,
  ): Promise<void> => {
    if (eventId === undefined) {
      return;
    }

    if (fireAuthUser === undefined) {
      return;
    }

    await save(
      { type: 'submitEmpty' },
      () =>
        deps.api.answers.add(
          eventId,
          pipe(Answer.defaultValue)
            .map((a) => ({ ...a, createdAt: DateUtils.now() }))
            .map((a) => ({
              ...a,
              user: {
                id: UserId.cast(fireAuthUser.uid),
                name: UserName.cast(fireAuthUser.displayName ?? ''),
              },
            })).value,
        ),
      dict.answerPage.answerLater.result,
    );
  };

  /* @internal */
  const onDeleteAnswerImpl = async (
    eventId: string | undefined,
    answerBeingEdited: Answer,
  ): Promise<void> => {
    if (eventId === undefined) {
      return;
    }

    await save(
      { type: 'delete' },
      () => deps.api.answers.delete(eventId, answerBeingEdited.id),
      {
        success:
          dict.answerPage.answerBeingEdited.deleteButton
            .deleteAnswerResultMessage,
        error:
          dict.answerPage.answerBeingEdited.deleteButton
            .deleteAnswerErrorMessage,
      },
    );
  };

  /* @internal */
  const onEditButtonClickImpl = (eventId: string | undefined): void => {
    if (eventId !== undefined) {
      deps.router.push(routes.event.answer.edit.href({ eventId }));
    }
  };

  /* @internal */
  const answerBeingEditedDispatch = (
    action: AnswerSelectionReducerAction,
  ): void => {
    updateAnswerBeingEdited((answerBeingEdited) => ({
      ...answerBeingEdited,
      selection: answerSelectionReducer(
        IMapMapped.create<
          DatetimeRange,
          AnswerSelectionValue,
          DatetimeRangeMapKey
        >(
          answerBeingEdited.selection.map((s) => [s.datetimeRange, s]),
          datetimeRangeToMapKey,
          datetimeRangeFromMapKey,
        ),
        action,
      )
        .map((s, d) => ({ datetimeRange: d, ...s }))
        .toValuesArray(),
    }));
  };

  const toggleProtectedSectionImpl = (user: SignedInUser | undefined): void => {
    updateAnswerBeingEdited((ans) => ({
      ...ans,
      user: Obj.update(ans.user, 'id', (uid) =>
        uid === null ? (mapNullable(user?.uid, UserId.cast) ?? null) : null,
      ),
    }));
  };

  /* callbacks using subscribed values */

  const onAnswerClick = (answer: Answer): void => {
    onAnswerClickImpl(answer, deps.auth.getFireAuthUserSnapshot());
  };

  const onAddAnswerButtonClick = (): void => {
    onAddAnswerButtonClickImpl(deps.auth.getFireAuthUserSnapshot());
  };

  const onEditButtonClick = (): void => {
    onEditButtonClickImpl(Optional.unwrap(deps.router.eventId$.getSnapshot()));
  };

  const onSubmitAnswerClickPromise = (): Promise<void> =>
    onSubmitAnswerImpl(
      Optional.unwrap(deps.router.eventId$.getSnapshot()),
      getAnswerBeingEditedSnapshot(),
    );

  const onSubmitAnswerClick = (): void => {
    onSubmitAnswerClickPromise().catch((error: unknown) => {
      console.error(error);
    });
  };

  const onSubmitEmptyAnswerClick = (): Promise<void> =>
    onSubmitEmptyAnswerImpl(
      Optional.unwrap(deps.router.eventId$.getSnapshot()),
      deps.auth.getFireAuthUserSnapshot(),
    );

  const onDeleteAnswerClick = (): Promise<void> =>
    onDeleteAnswerImpl(
      Optional.unwrap(deps.router.eventId$.getSnapshot()),
      getAnswerBeingEditedSnapshot(),
    );

  const toggleProtectedSection = (): void => {
    toggleProtectedSectionImpl(deps.auth.getFireAuthUserSnapshot());
  };

  const applyBatchInput = ({
    comment,
    selectedIconId,
    point,
  }: Readonly<{
    comment: string;
    selectedIconId: AnswerIconIdWithNone;
    point: AnswerIconPoint;
  }>): void => {
    answerBeingEditedDispatch({
      type: 'batch-input',
      comment,
      selectedIconId,
      point,
      checkboxState: getCheckboxesStateSnapshot(),
    });
  };

  /* combined values */

  const iconHeader$: InitializedObservable<
    | DeepReadonly<
        ReadonlyRecord<
          AnswerIconId,
          { iconDescription: string; onClick: () => void }
        >
      >
    | undefined
  > = deps.eventSchedule$.pipe(
    map(
      mapNullable((eventSchedule) => ({
        good: {
          iconDescription: eventSchedule.answerIcons.good.description,
          onClick: () => {
            answerBeingEditedDispatch({
              type: 'header',
              icon: 'good',
              datetimeRangeList: eventSchedule.datetimeRangeList,
              fairPoint: eventSchedule.answerIcons.fair.point,
            });
          },
        },
        fair: {
          iconDescription: eventSchedule.answerIcons.fair.description,
          onClick: () => {
            answerBeingEditedDispatch({
              type: 'header',
              icon: 'fair',
              datetimeRangeList: eventSchedule.datetimeRangeList,
              fairPoint: eventSchedule.answerIcons.fair.point,
            });
          },
        },
        poor: {
          iconDescription: eventSchedule.answerIcons.poor.description,
          onClick: () => {
            answerBeingEditedDispatch({
              type: 'header',
              icon: 'poor',
              datetimeRangeList: eventSchedule.datetimeRangeList,
              fairPoint: eventSchedule.answerIcons.fair.point,
            });
          },
        },
      })),
    ),
  );

  const answerBeingEditedList$: InitializedObservable<
    DeepReadonly<
      {
        key: string;
        datetimeRange: DatetimeRange;
        answerSelectionValue: AnswerSelectionValue;
        buttons: ReadonlyRecord<
          AnswerIconId,
          { description: string; onClick: () => void }
        >;
        onPointChange: (point: AnswerIconPoint) => void;
        onCommentChange: (comment: string) => void;
        onCheck: (checked: boolean) => void;
      }[]
    >
  > = derive(
    [deps.eventSchedule$, answerSelectionMap$],
    (e, answerSelectionMap) =>
      mapNullable(e, (eventSchedule) =>
        eventSchedule.datetimeRangeList.map(
          (d) =>
            ({
              key: datetimeRange2str(d),
              datetimeRange: d,
              answerSelectionValue: Optional.toNullable(
                answerSelectionMap.get(d),
              ) ?? {
                iconId: 'none',
                point: defaultIconPoint.none,
                comment: '',
              },
              buttons: {
                good: {
                  description: eventSchedule.answerIcons.good.description,
                  onClick: () => {
                    answerBeingEditedDispatch({
                      type: 'cell-icon',
                      datetimeRange: d,
                      icon: 'good',
                      fairPoint: eventSchedule.answerIcons.fair.point,
                    });
                  },
                },
                fair: {
                  description: eventSchedule.answerIcons.fair.description,
                  onClick: () => {
                    answerBeingEditedDispatch({
                      type: 'cell-icon',
                      datetimeRange: d,
                      icon: 'fair',
                      fairPoint: eventSchedule.answerIcons.fair.point,
                    });
                  },
                },
                poor: {
                  description: eventSchedule.answerIcons.poor.description,
                  onClick: () => {
                    answerBeingEditedDispatch({
                      type: 'cell-icon',
                      datetimeRange: d,
                      icon: 'poor',
                      fairPoint: eventSchedule.answerIcons.fair.point,
                    });
                  },
                },
              },
              onPointChange: (point: AnswerIconPoint) => {
                answerBeingEditedDispatch({
                  type: 'cell-point',
                  datetimeRange: d,
                  point,
                });
              },
              onCommentChange: (comment: string) => {
                answerBeingEditedDispatch({
                  type: 'cell-comment',
                  datetimeRange: d,
                  comment,
                });
              },
              onCheck: (checked: boolean) => {
                updateCheckboxesState((set) =>
                  checked ? set.add(d) : set.delete(d),
                );
              },
            }) as const,
        ),
      ) ?? [],
  );

  const onCheckAll = (checked: boolean): void => {
    const dates =
      Optional.unwrap(deps.eventSchedule$.getSnapshot())?.datetimeRangeList ??
      [];

    if (checked) {
      setCheckboxesState(
        ISetMapped.create<DatetimeRange, DatetimeRangeMapKey>(
          dates,
          datetimeRangeToMapKey,
          datetimeRangeFromMapKey,
        ),
      );
    } else {
      resetCheckboxesState();
    }
  };

  const hasUnanswered$: InitializedObservable<boolean> =
    answerBeingEditedList$.pipe(
      map((answerBeingEditedList) =>
        answerBeingEditedList.some(
          (a) => a.answerSelectionValue.iconId === 'none',
        ),
      ),
    );

  return {
    alertOnAnswerClickIsOpen$,
    answerBeingEdited$,
    submitButtonIsLoading$,
    checkboxesState$,
    batchInputFieldIsOpen$,
    answerBeingEditedSectionState$,
    answerBeingEditedList$,
    hasUnanswered$,
    iconHeader$,
    requiredParticipantsExist$,
    selectedAnswerUserName$,
    selectedDates$,
    setYearMonth$,
    submitButtonIsDisabled$,
    theNameIsAlreadyUsed$,
    userNameIsInvalid$,
    closeAlertOnAnswerClick,
    onAddAnswerButtonClick,
    onAnswerClick,
    onCancelEditingAnswer,
    onCommentChange,
    onDeleteAnswerClick,
    onEditButtonClick,
    onSubmitAnswerClick,
    onSubmitAnswerClickPromise,
    onSubmitEmptyAnswerClick,
    onUserNameChange,
    onWeightChange,
    toggleProtectedSection,
    toggleRequiredSection,
    applyBatchInput,
    toggleBatchInputField,
    onCheckAll,
  } as const;
};

export type AnswerPage = Readonly<{
  /** Whether the alert a click on an answer opens is open. */
  alertOnAnswerClickIsOpen$: InitializedObservable<boolean>;
  /** The answer as it is being written. */
  answerBeingEdited$: InitializedObservable<Answer>;
  submitButtonIsLoading$: InitializedObservable<boolean>;
  checkboxesState$: InitializedObservable<
    ISetMapped<DatetimeRange, DatetimeRangeMapKey>
  >;
  batchInputFieldIsOpen$: InitializedObservable<boolean>;
  answerBeingEditedSectionState$: InitializedObservable<SectionShown>;
  answerBeingEditedList$: InitializedObservable<
    DeepReadonly<
      {
        key: string;
        datetimeRange: DatetimeRange;
        answerSelectionValue: AnswerSelectionValue;
        buttons: ReadonlyRecord<
          AnswerIconId,
          { description: string; onClick: () => void }
        >;
        onPointChange: (point: AnswerIconPoint) => void;
        onCommentChange: (comment: string) => void;
        onCheck: (checked: boolean) => void;
      }[]
    >
  >;
  hasUnanswered$: InitializedObservable<boolean>;
  iconHeader$: InitializedObservable<
    | DeepReadonly<
        ReadonlyRecord<
          AnswerIconId,
          { iconDescription: string; onClick: () => void }
        >
      >
    | undefined
  >;
  requiredParticipantsExist$: InitializedObservable<boolean>;
  selectedAnswerUserName$: InitializedObservable<UserName | undefined>;
  selectedDates$: InitializedObservable<readonly YearMonthDate[]>;
  setYearMonth$: SynstateObservable<CalendarCurrentPageReducerState>;
  submitButtonIsDisabled$: InitializedObservable<boolean>;
  theNameIsAlreadyUsed$: InitializedObservable<boolean>;
  /** Empty, or already used by another answer: what the name's error says. */
  userNameIsInvalid$: InitializedObservable<boolean>;
  closeAlertOnAnswerClick: () => void;
  onAddAnswerButtonClick: () => void;
  onAnswerClick: (answer: Answer) => void;
  onCancelEditingAnswer: () => void;
  onCommentChange: (comment: string) => void;
  onDeleteAnswerClick: () => Promise<void>;
  onEditButtonClick: () => void;
  onSubmitAnswerClick: () => void;
  onSubmitAnswerClickPromise: () => Promise<void>;
  onSubmitEmptyAnswerClick: () => Promise<void>;
  onUserNameChange: (userName: UserName) => void;
  onWeightChange: (weight: Weight) => void;
  toggleProtectedSection: () => void;
  toggleRequiredSection: () => void;
  applyBatchInput: (
    input: Readonly<{
      comment: string;
      selectedIconId: AnswerIconIdWithNone;
      point: AnswerIconPoint;
    }>,
  ) => void;
  toggleBatchInputField: () => void;
  onCheckAll: (checked: boolean) => void;
}>;

/** How the section with the answer being written is drawn. */
export type SectionShown = 'creating' | 'editing' | 'hidden';

/**
 * The section with the answer being written: hidden, adding an answer, editing
 * one, or saving — a submit, an empty answer for later, or a delete — with the
 * section drawn as it was and its button spinning. While saving, nothing else
 * is started: a click on another answer would be wiped when the save clears the
 * fields, and a second save would write twice.
 */
type Section = Readonly<
  | { type: 'creating' }
  | { type: 'editing' }
  | { type: 'hidden' }
  | { type: 'saving'; shown: SectionShown }
>;

type SectionAction = Readonly<
  | { type: 'add' }
  | { type: 'cancel' }
  | { type: 'delete' }
  | { type: 'edit' }
  | { type: 'failed' }
  | { type: 'saved' }
  | { type: 'submit' }
  | { type: 'submitEmpty' }
>;

const hidden: Section = { type: 'hidden' } as const;

const sectionMachine = defineMachine<Section, SectionAction>()(
  {
    hidden: { add: 'creating', edit: 'editing', submitEmpty: 'saving' },
    creating: {
      add: 'creating',
      edit: 'editing',
      cancel: 'hidden',
      submit: 'saving',
      submitEmpty: 'saving',
    },
    editing: {
      add: 'creating',
      edit: 'editing',
      cancel: 'hidden',
      submit: 'saving',
      submitEmpty: 'saving',
      delete: 'saving',
    },
    saving: { saved: 'hidden', failed: ['creating', 'editing', 'hidden'] },
  },
  {
    hidden: {
      add: () => ({ type: 'creating' }),
      edit: () => ({ type: 'editing' }),
      submitEmpty: () => ({ type: 'saving', shown: 'hidden' }),
    },
    creating: {
      add: () => ({ type: 'creating' }),
      edit: () => ({ type: 'editing' }),
      cancel: () => hidden,
      submit: () => ({ type: 'saving', shown: 'creating' }),
      submitEmpty: () => ({ type: 'saving', shown: 'creating' }),
    },
    editing: {
      add: () => ({ type: 'creating' }),
      edit: () => ({ type: 'editing' }),
      cancel: () => hidden,
      submit: () => ({ type: 'saving', shown: 'editing' }),
      submitEmpty: () => ({ type: 'saving', shown: 'editing' }),
      delete: () => ({ type: 'saving', shown: 'editing' }),
    },
    saving: {
      saved: () => hidden,
      // Back to the section as it was drawn, what was typed kept.
      failed: (state) =>
        state.shown === 'hidden' ? hidden : { type: state.shown },
    },
  },
);

/** What the page reads of the signed-in user. */
export type SignedInUser = Readonly<{
  uid: string;
  displayName: string | null;
}>;
