# Security Specification & Data Invariants

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`memories`, `conversations`, `messages`, `projects`, `feedback`) can only be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and whose email is verified (`request.auth.token.email_verified == true`).
2. `ownerId` (or `uid` on `/users/{userId}`) must equal `request.auth.uid` on creation and remain immutable on update.
3. All `createdAt` and `updatedAt` timestamps must match `request.time`.
4. All path IDs (`userId`, `memoryId`, `conversationId`, `messageId`, `projectId`, `feedbackId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
5. No ghost fields are allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).
6. String and array fields enforce strict upper bounds to prevent resource poisoning.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/u1/memories/m1` -> DENIED
2. Cross-tenant read/list of `/users/u2/memories` by `u1` -> DENIED
3. Unverified email (`email_verified: false`) writing memory -> DENIED
4. Ghost field injection (`isAdmin: true`) on `/users/u1` creation -> DENIED
5. Identity spoofing (`ownerId: "u2"`) inside `/users/u1/memories/m1` -> DENIED
6. Mutating immutable `ownerId` or `createdAt` during memory update -> DENIED
7. Client-forged `createdAt` timestamp not equal to `request.time` -> DENIED
8. Oversized ID (`"a".repeat(300)`) or invalid characters (`"../bad"`) -> DENIED
9. Oversized `content` string (`> 4000` chars) on memory creation -> DENIED
10. Unbounded or non-numeric `embedding` array (`> 1024` dims or string element) -> DENIED
11. Orphaned message creation under a nonexistent parent conversation -> DENIED
12. Modifying `rating` feedback after creation with arbitrary extra fields -> DENIED
