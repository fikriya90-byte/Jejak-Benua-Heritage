/**
 * Test Matrix Specification — Jejak Benua Heritage Firestore Security Rules
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run with Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'ODCB coordinate leak in public_heritages', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Rawan penjarahan mapsUrl leak in public_heritages', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Regency outside 10 official Kaltim list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Ghost shadow field injection on create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin self-escalation to /admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified email spoofing bootstrapped admin', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Public list query leaking draft articles', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Non-admin read of /admin_heritages_private', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Citizen report created with terminal status Selesai', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Cross-user read of citizen_reports', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized/malformed document ID poisoning', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client-tampered createdAt timestamp', expected: 'PERMISSION_DENIED' },
] as const;
