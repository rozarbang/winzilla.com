# WINZILLA BOOK Firestore Security Specification

## 1. Data Invariants
1. **Workspace Ownership & Identity Binding**: Every document in `/workspaces/{workspaceId}` and its 11 subcollections must belong strictly to the authenticated, email-verified bootstrapped owner (`rozarbang@gmail.com`) where `workspaceId == request.auth.uid` and `data.ownerUid == request.auth.uid`.
2. **Parent Existence (Master Gate)**: No subcollection record (`accounts`, `paymentAccounts`, `dwRequests`, `bets`, `ledger`, `settlements`, `matches`, `gameApis`, `casinoGames`, `history`, `dailyBranchHistory`) can be read, created, updated, or deleted unless `/workspaces/{workspaceId}` exists and its `ownerUid` equals `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `ownerUid` and `fbCreatedAt` (set via server timestamp `request.time` on creation) can never be altered on any subsequent update; `fbUpdatedAt` must always equal `request.time` on both `create` and `update`.
4. **Strict Schema & Volumetric Bounds**: No unknown/shadow fields are permitted (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update). Every string is type-checked and length-bounded (`<= 750000` for compressed slip/scanner images, `<= 32..1000` for text fields), and all arrays are size-bounded (`<= 25`).
5. **Path ID Poisoning Guard**: All single-document operations (`get`, `create`, `update`, `delete`) validate path variables against `^[a-zA-Z0-9_\-]+$` with length `1..128`.
6. **Admin Isolation**: Only the verified owner (`email_verified == true`) can create or mutate `/admins/{userId}`, and unauthenticated/anonymous/unverified tokens are denied globally by the default-deny catch-all.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Workspace Read/Write**: Signed-out caller attempts `get` or `setDoc` on `/workspaces/user123` -> `PERMISSION_DENIED`.
2. **Email Spoofing (`email_verified: false`)**: Caller has `email: "rozarbang@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Non-Owner Authenticated Probe**: Signed-in verified caller `other@example.com` (`uid: "attacker-uid"`) tries reading `/workspaces/owner-uid/accounts/acc-1` -> `PERMISSION_DENIED`.
4. **Cross-Tenant `ownerUid` Injection**: Caller attempts to create `/workspaces/{uid}/accounts/acc-1` with `"ownerUid": "someone-else"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Valid owner sends `{ ..., "isSuperAdmin": true, "extraField": "hack" }` on create or update -> `PERMISSION_DENIED`.
6. **Client-Forged Timestamp (`fbCreatedAt` / `fbUpdatedAt`)**: Payload sends a manual ISO/date timestamp instead of `request.time` (`serverTimestamp()`) -> `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: Update attempts to change `ownerUid` or `fbCreatedAt` on `/workspaces/{uid}/accounts/acc-1` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Document creation targets an invalid 200-char or special-character document ID (`acc$../evil`) -> `PERMISSION_DENIED`.
9. **String / Image Resource Exhaustion**: `WorkspaceAccount.username` > 64 chars or `WorkspacePaymentAccount.scannerImage` > 750,000 bytes -> `PERMISSION_DENIED`.
10. **Array Overflow Attack**: `WorkspaceAccount.enabledSports` contains 30 entries (> 20 max) or non-string element `[123]` -> `PERMISSION_DENIED`.
11. **Orphaned Subcollection Write**: Attempting to create `/workspaces/nonexistent/paymentAccounts/pa-1` before parent workspace exists -> `PERMISSION_DENIED`.
12. **Unfiltered Collection Listing Scrape**: Non-owner or query missing `where('ownerUid', '==', auth.uid)` attempts `list` on `/workspaces/{uid}/accounts` -> `PERMISSION_DENIED`.
