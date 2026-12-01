# Security Specification — AI 윤리 재판소: 시그널 이스케이프

## 1. Data Invariants
1. **Server Ownership**: Every `/servers/{serverId}` and `/serverCodes/{code}` must be owned by a verified authenticated user (`ownerId == request.auth.uid`). Only the server owner or `isAdmin()` can modify, close, or delete a server or add custom cases.
2. **Lookup Isolation**: `/serverCodes/{code}` allows single-document `get` by verified signed-in users so students with the exact code can join, while `list` queries are strictly restricted to `ownerId == request.auth.uid || isAdmin()` to prevent enumerating active classroom servers.
3. **Participant Integrity**: A `/servers/{serverId}/participants/{participantId}` document must have `participantId == request.auth.uid`, `studentUid == request.auth.uid`, must reference an existing `/servers/{serverId}` whose `status == 'open'`, and `serverOwnerId` must match the parent server's `ownerId`.
4. **Submission Integrity & Terminal Lock**: A `/servers/{serverId}/submissions/{submissionId}` document must belong to an existing open server, `studentUid == request.auth.uid`, and `submissionId` must match `${request.auth.uid}_${caseId}`. Submissions are immutable once created (except by server owner/admin cleanup).
5. **Temporal Integrity**: `createdAt`, `joinedAt`, and `updatedAt` must equal `request.time`. Immortal fields (`ownerId`, `createdAt`, `joinedAt`, `serverId`, `studentUid`) cannot be modified on update.
6. **Size & Type Bounds**: Every string and array is strictly length-bounded to prevent Denial-of-Wallet payload poisoning.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/servers/srv_1` without `request.auth` -> DENIED.
2. **Unverified Email Spoof**: Creating `/servers/srv_1` with `email: "mandy03122@gmail.com"` and `email_verified: false` -> DENIED.
3. **Shadow Field Injection**: Creating `/servers/srv_1` with extra key `isAdmin: true` -> DENIED by `keys().hasOnly(...)`.
4. **ID Poisoning**: Reading or writing `/servers/a...1500chars` -> DENIED by `isValidId()`.
5. **Owner Spoofing**: Creating `/servers/srv_1` with `ownerId: "someone_else"` -> DENIED by `ownerId == request.auth.uid`.
6. **Server Enumeration**: Listing `/servers` or `/serverCodes` without `where('ownerId', '==', uid)` as a non-admin -> DENIED by `allow list`.
7. **Orphan Participant**: Creating `/servers/nonexistent/participants/uid1` -> DENIED by `exists()` on parent server.
8. **Closed Server Join**: Creating a participant in a server with `status: 'closed'` -> DENIED by parent server status check.
9. **Other Student Tampering**: Updating `/servers/srv_1/participants/other_uid` as `uid1` -> DENIED.
10. **Immutable Field Overwrite**: Updating `/servers/srv_1` to change `ownerId` or `createdAt` -> DENIED.
11. **Oversized Array / String**: Writing `reasoning` > 800 chars or `activeCaseIds` > 20 items -> DENIED.
12. **Self-Assigned Admin**: Writing `/admins/{uid}` as a non-admin user -> DENIED.
