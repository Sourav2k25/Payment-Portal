# Security Specification & Payload-First TDD

## 1. Core Data Invariants
1. **Strict Role Separation**: Only verified Admins (`isBootstrappedAdmin()` or existing `/admins/{uid}`) may create/edit user accounts, change roles/statuses, set global rates, manage payment periods, assign custom Ads payment amounts, or record payments.
2. **Self-Registration & Privilege Escalation Prevention**: Users cannot create their own `/users/{uid}` or `/admins/{uid}` document with `role: 'admin'` or elevate their own role/status.
3. **PII & Data Isolation**: Editors can ONLY read (`get` / `list`) their own `/users/{uid}`, `/submissions`, and `/payments` records where `editorId == request.auth.uid`. Blanket collection reads for non-admins are strictly denied.
4. **Server-Side Rate & Financial Integrity**:
   - On submission creation, `payableAmount` for `TGL` MUST strictly equal `/settings/global.tglRate`, `LongForm` MUST strictly equal `/settings/global.longFormRate`, and `Ads` MUST be `null`.
   - `paymentPeriodId` MUST reference an existing document in `/paymentPeriods/{paymentPeriodId}`.
   - `submittedAt` and `updatedAt` MUST equal `request.time`.
   - Editors cannot modify `payableAmount`, `paymentEligible`, `exclusionReason`, `qualityStatus`, `adminNote`, `editorId`, `workType`, or `submittedAt` after creation.
5. **Immutable Financial Ledger**: Documents in `/payments/{paymentId}` are append-only (`allow update, delete: if false`) and can only be created by Admins with positive `amountPaid` and server `createdAt == request.time`.
6. **Active Account Gate**: Deactivated editors (`status == 'inactive'`) are blocked from creating or updating submissions.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Unverified user with `email: 'souravbarua374@gmail.com'` (`email_verified: false`) attempts to read `/users` or write `/settings/global`.
2. **Self-Promotion to Admin**: Authenticated editor attempts to create `/admins/{myUid}` or update `/users/{myUid}` with `{ role: 'admin' }`.
3. **Ghost Field Shadow Update**: Editor creates a submission including an extra unknown field `{ isAdminApproved: true }`.
4. **Rate Spoofing on TGL Submission**: Editor submits `workType: 'TGL'` with `payableAmount: 50000` instead of `/settings/global.tglRate` (6000).
5. **Self-Pricing an Ads Submission**: Editor submits `workType: 'Ads'` with `payableAmount: 15000` instead of `null`.
6. **Orphaned Payment Period**: Editor submits a video with `paymentPeriodId: 'non_existent_period_999'`.
7. **Identity Spoofing on Submission**: Editor A submits a video with `editorId: 'editor_B_uid'`.
8. **Cross-Editor PII/Data Read**: Editor A attempts `get(/users/editor_B_uid)` or `list(/submissions)` without `where('editorId', '==', uid)`.
9. **Editor Modifying Payable Amount**: Editor attempts `updateDoc` on their own submission changing `payableAmount` or `qualityStatus`.
10. **Editor Recording Fake Payment**: Editor attempts `setDoc` on `/payments/pay_fake_1` to mark themselves paid.
11. **Timestamp Forgery**: Editor submits a video with a backdated client timestamp `submittedAt` instead of `serverTimestamp()`.
12. **Path ID Poisoning / Oversized Payload**: User attempts write with a 2KB document ID or a 5,000-char title string exceeding schema bounds.
