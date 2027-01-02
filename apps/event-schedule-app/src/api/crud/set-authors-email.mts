import { firestorePaths } from 'event-schedule-app-shared';
import { doc, setDoc } from 'firebase/firestore';
import { Result, unknownToString } from 'ts-data-forge';
import type { ReadonlyRecord, StrictPick } from 'ts-type-forge';
import type { FirebaseHandles } from '../firebase.mjs';

/**
 * Stores `email` as where the notifications of an event go. The Firestore rules
 * take only the verified email of the signed-in account, and read both from its
 * ID token. One made before the email was verified says for up to an hour that it
 * is not, while the account's own `emailVerified` is already `true` once the page
 * is loaded again, so such a token is made anew first.
 */
export const setAuthorsEmail =
  ({
    firestoreEvents,
    fbAuth,
  }: StrictPick<FirebaseHandles, 'firestoreEvents'> &
    Readonly<{
      fbAuth: Readonly<{
        currentUser: Readonly<{
          getIdToken: (forceRefresh: boolean) => Promise<string>;
          getIdTokenResult: () => Promise<
            Readonly<{ claims: ReadonlyRecord<string, unknown> }>
          >;
        }> | null;
      }>;
    }>) =>
  (eventId: string, email: string): Promise<Result<void, string>> =>
    Result.fromPromise(
      (async () => {
        const token = await fbAuth.currentUser?.getIdTokenResult();

        if (
          token?.claims['email_verified'] !== true ||
          token.claims['email'] !== email
        ) {
          await fbAuth.currentUser?.getIdToken(true);
        }

        await setDoc(
          doc(
            firestoreEvents,
            eventId,
            firestorePaths.internal,
            firestorePaths.values,
          ),
          { [firestorePaths.email]: email },
        );
      })(),
    ).then(Result.fold(() => undefined, unknownToString));
