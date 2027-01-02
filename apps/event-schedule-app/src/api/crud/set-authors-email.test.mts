import { initializeApp } from 'firebase/app';
import { collection, getFirestore, setDoc } from 'firebase/firestore';
import { Result } from 'ts-data-forge';
import { setAuthorsEmail } from './set-authors-email.mjs';

// Nothing here reaches a server: `setDoc` is replaced.
vi.mock(import('firebase/firestore'), async (importOriginal) => ({
  ...(await importOriginal()),
  setDoc: vi.fn(() => Promise.resolve()),
}));

const firestoreEvents = collection(
  getFirestore(
    initializeApp(
      { projectId: 'demo-event-schedule-app' },
      'set-authors-email-test',
    ),
  ),
  'events_v7',
);

describe(setAuthorsEmail, () => {
  beforeEach(() => {
    vi.mocked(setDoc).mockReset();
  });

  test.each([
    {
      name: 'was made before the email was verified',
      claims: { email: 'bob@example.com', email_verified: false },
    },
    {
      name: 'names another email',
      claims: { email: 'old@example.com', email_verified: true },
    },
  ] as const)(
    'writes the email once an ID token that $name is made anew',
    async ({ claims }) => {
      const { calls, add } = recordedCalls();

      const result = await setAuthorsEmail({
        firestoreEvents,
        fbAuth: fakeAuth(claims, () => {
          add('token');

          return Promise.resolve('token');
        }),
      })('e1', 'bob@example.com');

      assert.isTrue(Result.isOk(result));

      assert.deepStrictEqual(calls, ['token', written]);
    },
  );

  test('writes the email with an ID token that has it verified already', async () => {
    const { calls } = recordedCalls();

    const result = await setAuthorsEmail({
      firestoreEvents,
      fbAuth: fakeAuth({ email: 'bob@example.com', email_verified: true }, () =>
        Promise.reject(new Error('offline')),
      ),
    })('e1', 'bob@example.com');

    assert.isTrue(Result.isOk(result));

    assert.deepStrictEqual(calls, [written]);
  });

  test('fails when the ID token cannot be made anew', async () => {
    const { calls } = recordedCalls();

    const result = await setAuthorsEmail({
      firestoreEvents,
      fbAuth: fakeAuth(
        { email: 'bob@example.com', email_verified: false },
        () => Promise.reject(new Error('offline')),
      ),
    })('e1', 'bob@example.com');

    assert.isTrue(Result.isErr(result));

    assert.deepStrictEqual(calls, []);
  });
});

const written = 'set events_v7/e1/internal/values {"email":"bob@example.com"}';

/** What is called, in order; the next `setDoc` is added as it is called. */
const recordedCalls = (): Readonly<{
  calls: readonly string[];
  add: (call: string) => void;
}> => {
  const mut_calls: string[] = [];

  const add = (call: string): void => {
    mut_calls.push(call);
  };

  vi.mocked(setDoc).mockImplementationOnce((ref, data) => {
    add(`set ${ref.path} ${JSON.stringify(data)}`);

    return Promise.resolve();
  });

  return { calls: mut_calls, add } as const;
};

const fakeAuth = (
  claims: Readonly<{ email: string; email_verified: boolean }>,
  refresh: () => Promise<string>,
): Parameters<typeof setAuthorsEmail>[0]['fbAuth'] =>
  ({
    currentUser: {
      getIdToken: (forceRefresh) => {
        assert.isTrue(forceRefresh);

        return refresh();
      },
      getIdTokenResult: () => Promise.resolve({ claims }),
    },
  }) as const;
