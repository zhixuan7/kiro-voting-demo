import { AppError } from './errors';

/** Subset of the AppSync `identity` object used by the handlers. */
export interface AppSyncIdentity {
  sub?: string;
  groups?: string[] | null;
  claims?: Record<string, unknown>;
  cognitoIdentityId?: string;
  cognitoIdentityAuthType?: string;
  accountId?: string;
}

export const ADMIN_GROUP = 'Admin';

function groupsOf(identity: AppSyncIdentity | null | undefined): string[] {
  if (!identity) return [];
  const claim = identity.claims?.['cognito:groups'];
  const fromClaims = Array.isArray(claim) ? claim.filter((g): g is string => typeof g === 'string') : [];
  const fromIdentity = Array.isArray(identity.groups) ? identity.groups : [];
  return [...fromClaims, ...fromIdentity];
}

/** True only for an authenticated Cognito user pool caller whose groups contain `Admin`. */
export function isAdmin(identity: AppSyncIdentity | null | undefined): boolean {
  if (!identity || typeof identity.sub !== 'string' || identity.sub.length === 0) return false;
  return groupsOf(identity).includes(ADMIN_GROUP);
}

export function requireAdmin(identity: AppSyncIdentity | null | undefined): void {
  if (!isAdmin(identity)) throw new AppError('UNAUTHORIZED');
}

/**
 * Owner identity derived from the auth context only: Cognito identity ID for identity pool callers (guest or signed in),
 * user pool `sub` otherwise. Request arguments are never consulted.
 */
export function ownerIdentity(identity: AppSyncIdentity | null | undefined): string {
  const id = identity?.cognitoIdentityId || identity?.sub;
  if (!id) throw new AppError('UNAUTHORIZED');
  return id;
}
