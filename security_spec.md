# Firestore Security Specification

## 1. Data Invariants
1. Only the authenticated, email-verified portfolio owner (`naseehaniyas2004@gmail.com`) may create, update, or delete `/portfolio/resume` or `/projects/{projectId}`.
2. Every published resume document must reference a Firebase Storage HTTPS download URL (`firebasestorage.googleapis.com` or `storage.googleapis.com`), a valid `resume/*.pdf` storage path, MIME type `application/pdf`, and a positive file size up to 10 MB (`10485760` bytes).
3. Author identity (`uploadedBy == request.auth.uid` on `/portfolio/resume`, `ownerUid == request.auth.uid` on `/projects/{projectId}`) and creation timestamps (`uploadedAt == request.time`, `createdAt == request.time`) are enforced on create and remain immutable on update.
4. No shadow/ghost fields are allowed (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` + entity validator on update).
5. Unauthenticated visitors can `get` `/portfolio/resume` (and `/test/connection` for health check) and read `/projects/{projectId}` (no PII stored on project cards); `list` on `/portfolio` is denied.
6. Project arrays (`tools` <= 12, `objectives` <= 10) and string lengths are strictly bounded to prevent resource poisoning.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated create on `/portfolio/resume` or `/projects/{projectId}` -> `PERMISSION_DENIED`
2. Non-owner verified user (`attacker@example.com`) write to `/portfolio/resume` or `/projects/{projectId}` -> `PERMISSION_DENIED`
3. Unverified email spoof (`email: naseehaniyas2004@gmail.com`, `email_verified: false`) -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) on create or update -> `PERMISSION_DENIED`
5. Non-HTTPS or HTML/data URL (`downloadUrl: "data:text/html,<script>"`) -> `PERMISSION_DENIED`
6. Path traversal in `storagePath` (`"../secrets/a.pdf"`) -> `PERMISSION_DENIED`
7. Oversized arrays (`tools` > 12 or `objectives` > 10) or non-string first array elements -> `PERMISSION_DENIED`
8. Zero-byte or oversized PDF (`size: 0` or `size: 999999999`) -> `PERMISSION_DENIED`
9. Spoofed `uploadedBy` or `ownerUid` (`"other-uid"`) -> `PERMISSION_DENIED`
10. Client-forged `updatedAt` timestamp (not `request.time`) -> `PERMISSION_DENIED`
11. Mutating immutable `uploadedAt`, `createdAt`, `uploadedBy`, or `ownerUid` during update -> `PERMISSION_DENIED`
12. Collection scraping via `list` on `/portfolio` or oversized docId (>128 chars) -> `PERMISSION_DENIED`
