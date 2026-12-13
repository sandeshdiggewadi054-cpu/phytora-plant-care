# PHYTORA Security Specification (Phase 0 TDD)

## Data Invariants
1. **Strict Account Isolation**: Every user document and subcollection (`/users/{userId}/...`) is readable and writable exclusively by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **PII Separation**: Email addresses are stored solely in `/users/{userId}/private/info`, isolated from `/users/{userId}` gardener display preferences.
3. **Referential Integrity**: Every `CareTask`, `CareLog`, and `GrowthEntry` must reference a `plantId` that exists in the same user's `/plants` collection.
4. **Temporal & Ownership Immutability**: `ownerId` and `createdAt` are immutable after document creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking**: Once a `CareTask` has `completed == true`, it cannot be uncompleted or modified via `update`.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-User Read**: User B attempts `get` or `list` on `/users/{userA}/plants`.
2. **Cross-User Write**: User B attempts `create` on `/users/{userA}/plants/p1` with `ownerId: userA`.
3. **Owner Spoofing**: User A attempts `create` on `/users/{userA}/plants/p1` with `ownerId: userB`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create` on `/users/{userA}/plants/p1`.
5. **Shadow / Ghost Field Injection**: User A creates a plant with extra undocumented field `isAdmin: true`.
6. **ID Poisoning**: User A writes `/users/{userA}/plants/` with a 500-character or invalid-character ID (`../../admin`).
7. **PII Leak Attempt**: User B attempts `get` on `/users/{userA}/private/info`.
8. **Timestamp Forgery**: User A attempts `create` on `/users/{userA}/plants/p1` with client-backdated `createdAt`.
9. **Immutable Field Mutation**: User A updates `/users/{userA}/plants/p1` attempting to alter `ownerId` or `createdAt`.
10. **Terminal Task Tampering**: User A attempts `update` on a `CareTask` whose existing `completed` is `true`.
11. **Oversized Array Exhaustion**: User A submits `commonProblems` array with `> 10` items or non-string first element.
12. **Orphaned CareTask Creation**: User A creates a `CareTask` referencing a non-existent `plantId`.
