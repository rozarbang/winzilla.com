/**
 * Phase 0 TDD Specification Tests for WINZILLA BOOK Firestore Rules
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const OWNER_UID = 'owner-uid-001';
export const OWNER_EMAIL = 'rozarbang@gmail.com';

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated workspace read',
    collectionPath: `workspaces/${OWNER_UID}`,
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email spoofing without email_verified',
    collectionPath: `workspaces/${OWNER_UID}`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: false },
    payload: { ownerUid: OWNER_UID, ownerEmail: OWNER_EMAIL, siteName: 'WINZILLA BOOK' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-owner verified user reads workspace account',
    collectionPath: `workspaces/${OWNER_UID}/accounts/acc-sdm-root`,
    operation: 'get',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-tenant ownerUid mismatch on account create',
    collectionPath: `workspaces/${OWNER_UID}/accounts/acc-1`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: 'different-uid', id: 'acc-1', username: 'test1', role: 'CLIENT' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection on paymentAccounts create',
    collectionPath: `workspaces/${OWNER_UID}/paymentAccounts/pa-1`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: OWNER_UID, accountId: 'dash-1', id: 'pa-1', ghostBypass: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-forged timestamp instead of request.time',
    collectionPath: `workspaces/${OWNER_UID}`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: {
      ownerUid: OWNER_UID,
      ownerEmail: OWNER_EMAIL,
      siteName: 'WINZILLA BOOK',
      fbCreatedAt: '2026-01-01T00:00:00Z',
      fbUpdatedAt: '2026-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Mutation of immutable ownerUid on workspace update',
    collectionPath: `workspaces/${OWNER_UID}`,
    operation: 'update',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: 'hijacked-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path variable ID poisoning with invalid characters',
    collectionPath: `workspaces/${OWNER_UID}/dwRequests/dw$bad_id!`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: OWNER_UID, id: 'dw$bad_id!' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized username exceeding maxLength 64',
    collectionPath: `workspaces/${OWNER_UID}/accounts/acc-long`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: OWNER_UID, id: 'acc-long', username: 'x'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Enabled sports array overflow or wrong item type',
    collectionPath: `workspaces/${OWNER_UID}/accounts/acc-arr`,
    operation: 'create',
    auth: { uid: OWNER_UID, email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: OWNER_UID, id: 'acc-arr', enabledSports: [123, 456] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned subcollection write without parent workspace document',
    collectionPath: `workspaces/missing-workspace/paymentAccounts/pa-orphan`,
    operation: 'create',
    auth: { uid: 'missing-workspace', email: OWNER_EMAIL, email_verified: true },
    payload: { ownerUid: 'missing-workspace', accountId: 'dash-1', id: 'pa-orphan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Non-owner attempts collection list scrape',
    collectionPath: `workspaces/${OWNER_UID}/accounts`,
    operation: 'list',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
