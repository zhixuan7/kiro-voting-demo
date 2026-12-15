import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { fetchAuthSession } from 'aws-amplify/auth';
import { useEffect, useState, type ReactNode } from 'react';
import { RequireAdmin } from './RequireAdmin';

function GroupCheck({ signOut, children }: { signOut?: () => void; children: ReactNode }) {
  const [groups, setGroups] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchAuthSession({ forceRefresh: true })
      .then((session) => {
        const claim = session.tokens?.accessToken.payload['cognito:groups'];
        if (!cancelled) setGroups(Array.isArray(claim) ? claim.map(String) : []);
      })
      .catch(() => !cancelled && setGroups([]));
    return () => {
      cancelled = true;
    };
  }, []);
  if (groups === null) return <p className="px-2 py-5 text-center text-muted">Checking your permissions…</p>;
  return (
    <RequireAdmin groups={groups} onSignOut={signOut}>
      {children}
    </RequireAdmin>
  );
}

/** Cognito sign-in. Public sign-up is hidden here and disabled on the user pool, so only invited admins can sign in. */
export function AdminGate({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-page px-2 py-4 md:px-3">
      <Authenticator hideSignUp>{({ signOut }) => <GroupCheck signOut={signOut}>{children}</GroupCheck>}</Authenticator>
    </div>
  );
}
