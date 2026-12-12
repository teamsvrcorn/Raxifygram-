# Raxifygram Security Specification (Phase 0)

## 1. Data Invariants
1. A public `Profile` document cannot be created with `role == 'admin'` or `isVerified == true` unless the caller is a verified platform admin (`isAdmin()`).
2. A `Profile`'s `uid` is immutable after creation (`incoming().uid == existing().uid`).
3. Only `isAdmin()` can transition a `Profile` status between `active`, `suspended`, `banned`, and `disabled`, or toggle `isVerified`.
4. `UserPrivate` PII (`email`, preferences, linked handles) is isolated and readable/writable only by its owner (`uid == request.auth.uid`) or `isAdmin()`.
5. A `Post` or `Reel` can only be created with `authorUid == request.auth.uid`, `status == 'active'`, `likesCount == 0`, `commentsCount == 0`, and `createdAt == request.time`.
6. A `Report` can only be created by an authenticated verified user with `reporterUid == request.auth.uid`, `status == 'open'`, and `adminDecision == 'none'`. Only `isAdmin()` can update `status` or `adminDecision`.
7. `SupportTicket` and `SupportMessage` documents are accessible only to the ticket owner (`userUid == request.auth.uid`) or `isAdmin()`. Only `isAdmin()` may post messages with `senderRole == 'agent'`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Assigned Admin**: `create /profiles/attacker` with `{ role: 'admin', isVerified: true, uid: attackerUid }` by non-admin.
2. **Identity Spoofing on Profile**: `create /profiles/victim` with `{ uid: victimUid }` by `attackerUid`.
3. **Shadow Field Injection on Profile**: `update /profiles/attacker` adding `{ shadowAdmin: true }`.
4. **Privilege Escalation on Update**: `update /profiles/attacker` changing `isVerified: true` or `role: 'admin'`.
5. **PII Scraping**: `get /users_private/victimUid` by `attackerUid`.
6. **Admin Table Tampering**: `create /admins/attackerUid` by `attackerUid`.
7. **Post Author Spoofing**: `create /posts/p1` with `{ authorUid: victimUid }` by `attackerUid`.
8. **Fake Likes Inflation**: `create /posts/p1` with `{ likesCount: 99999 }` by non-admin.
9. **Unauthorized Post Deletion**: `delete /posts/victimPost` by `attackerUid`.
10. **Report Self-Resolution**: `update /reports/r1` with `{ status: 'dismissed', adminDecision: 'dismissed' }` by non-admin.
11. **Support Agent Impersonation**: `create /support_tickets/t1/messages/m1` with `{ senderRole: 'agent' }` by non-admin.
12. **Resource Poisoning ID**: `create /posts/` + 200-char invalid ID string.
