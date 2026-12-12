/**
 * Security Rules Verification Suite (Dirty Dozen Assertions)
 * Verifies that all 12 adversarial payloads are rejected by firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Self-Assigned Admin on Profile Create', path: '/profiles/attacker', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Identity Spoofing on Profile Create', path: '/profiles/victim', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow Field Injection on Profile Update', path: '/profiles/attacker', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Blue Tick Privilege Escalation on Update', path: '/profiles/attacker', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-User PII Read on users_private', path: '/users_private/victimUid', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unauthorized Admin Doc Creation', path: '/admins/attackerUid', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Post Author UID Spoofing', path: '/posts/p1', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Artificial Likes Count Injection', path: '/posts/p1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Cross-User Post Deletion', path: '/posts/victimPost', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-Admin Report Resolution', path: '/reports/r1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Support Agent Role Impersonation', path: '/support_tickets/t1/messages/m1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Oversized Document ID Poisoning', path: '/posts/' + 'x'.repeat(200), expected: 'PERMISSION_DENIED' },
];
