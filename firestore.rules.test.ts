// Verification specification for Firestore Security Rules invariants
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated read on user profile', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read on memories subcollection', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write attempt', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection on create', expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing via mismatched ownerId', expected: 'PERMISSION_DENIED' },
  { name: 'Mutating immutable createdAt/ownerId on update', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid document ID path variable', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized memory content exceeding 4000 chars', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized or non-numeric embedding array', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned message without existing parent conversation', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow update adding unlisted keys', expected: 'PERMISSION_DENIED' },
] as const;
