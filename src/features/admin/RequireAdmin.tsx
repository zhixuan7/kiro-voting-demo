import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export const ADMIN_GROUP = 'Admin';

interface Props {
  /** Cognito groups of the signed-in user. */
  groups: readonly string[];
  onSignOut?: () => void;
  children: ReactNode;
}

/** Renders the children only for members of the Admin group. The backend re-checks the group on every admin call. */
export function RequireAdmin({ groups, onSignOut, children }: Props) {
  if (groups.includes(ADMIN_GROUP)) return <>{children}</>;
  return (
    <section role="alert" className="mx-auto max-w-[560px] px-2 py-8 text-center">
      <ShieldAlert size={48} className="mx-auto text-danger" aria-hidden="true" />
      <h1 className="mt-1 text-3xl font-bold">Access denied</h1>
      <p className="mt-1 text-muted">Your account is not in the Admin group, so you cannot manage voting sessions.</p>
      {onSignOut && (
        <Button className="mt-2" variant="secondary" onClick={onSignOut}>
          Sign out
        </Button>
      )}
    </section>
  );
}
