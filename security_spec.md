# PrimeDrive Motors — Security & Access Specification

## Core Security Guarantees
1. **Crypto-Only Payments**: Zero credit card, debit card, or Stripe endpoints exist. Only public wallet deposit addresses are stored in `showroomSettings` (never private keys or seed phrases).
2. **Server/Admin-Only Payment Verification**: Customers can submit a transaction hash (`txHash`) moving `cryptoPaymentStatus` from `awaiting_payment` to `submitted`. Customers **cannot** write `verified` or `rejected` to either `orders` or `cryptoPayments` — only verified Admins can verify crypto payments.
3. **Doorstep Test-Drive Lifecycle Enforcement**:
   - New orders must start in `orderStatus == 'Dispatch Requested'` or `'Crypto Payment Submitted'`, never `'Payment Verified'`, `'Driver Dispatched'`, or `'Order Confirmed'`.
   - Customers may cancel before dispatch (`Dispatch Requested` / `Crypto Payment Submitted` -> `Cancelled`), submit/resubmit crypto `txHash` proof, or confirm/decline the car purchase **only** after arrival/test drive (`Arrived for Test Drive` / `Inspection / Test Drive` -> `Order Confirmed` / `Declined After Drive`).
   - Assigned active Drivers may update only `orderStatus` (advancing `Driver Dispatched` -> `Arrived for Test Drive` -> `Inspection / Test Drive`), `driverNotes`, and `updatedAt`.
4. **Admin-Panel-Only Live Support Chat**:
   - `supportChats/{chatId}` uses `chatId == customerId` (`request.auth.uid`).
   - Only the owning customer and verified Admins can read or write a chat thread or its `messages` subcollection.
   - `senderRole == 'admin'` is enforced strictly by `isAdmin()`.
   - Messages are immutable (`allow update: if false`).
5. **Bootstrapped Admin Guard**: Admin email check (`arifmahr993@gmail.com`) requires `request.auth.token.email_verified == true`.
6. **Least Privilege & Eight Pillars**: Default-deny catch-all first, strict `isValidId` on single-doc ops, `affectedKeys().hasOnly(...)` on every `update`, `.size()` limits on all strings/lists, and `request.time` validation on timestamps.
