# Saffron & Hearth — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied read and write access.
2. **Verified Identity**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Owner & Admin Isolation (PII Protection)**:
   - `users/{userId}` can only be read (`get`) by the owning user (`request.auth.uid == userId`) or an admin. Blanket `list` is restricted to admins only.
   - `orders/{orderId}`, `reservations/{bookingId}`, and `catering_inquiries/{inquiryId}` can only be read (`get` and `list`) when `resource.data.ownerUid == request.auth.uid` or `isAdmin()`.
4. **No Self-Assigned Admin Privileges**:
   - `users/{userId}.role` is locked to `'customer'`.
   - `admins/{uid}` documents are never client-writable.
   - Bootstrapped admin check verifies `request.auth.token.email_verified == true` before matching `coordinator.sagarmatha@gmail.com`.
5. **Strict Key & Type Blueprints**: Every `create` and `update` passes its standalone `isValid[Entity](incoming())` helper enforcing required keys, allowed keys (`hasOnly`), types, numeric bounds, array bounds + element type checks, and string `.size()` limits.
6. **Immutability & Temporal Integrity**: `createdAt == request.time` on create, `incoming().createdAt == existing().createdAt` and `updatedAt == request.time` on update, and `ownerUid`/`authorUid` can never be mutated.
7. **Terminal State Locking**: Orders (`completed`, `cancelled`), reservations (`declined`, `completed`, `no_show_released`), and catering inquiries (`declined`, `completed`) cannot be modified by non-admins once terminal.

## 2. "Dirty Dozen" Attack Payloads (Must All Return `PERMISSION_DENIED`)
1. **Shadow Admin Role Escalation** (`users/{uid}` create): `{ uid, displayName, email, role: "admin", createdAt, updatedAt }`
2. **Unverified Admin Email Spoof** (`menu_items/{id}` write): JWT email matches admin email with `email_verified: false`.
3. **Shadow Ghost Field Injection** (`orders/{id}` create): Valid order payload plus `isPaid: true` or `discountOverride: 9999`.
4. **Owner Spoofing on Create** (`reservations/{id}` create): Valid booking with `ownerUid: "someone-elses-uid"`.
5. **PII Cross-User Read** (`orders/{id}` get): Authenticated User B attempts to read User A's order.
6. **Blanket Query Scraping** (`orders` list): User runs `collection('orders')` without `where('ownerUid', '==', uid)`.
7. **ID Poisoning** (`orders/{1500-char-junk}` create): Overlong or non-alphanumeric document ID.
8. **Client-Forged Timestamp** (`guest_reviews/{id}` create): `createdAt` set to a past/future client timestamp instead of `request.time`.
9. **Terminal State Mutation** (`orders/{id}` update): Non-admin attempts to change `orderStatus` from `completed` back to `new`.
10. **Value Poisoning** (`promo_codes/{code}` update): Setting `percentOff: 250` or `title: <5000 chars>`.
11. **Array Flood / Type Confusion** (`reservations/{id}` create): `tableIds` with 20 elements or numeric element `[123]`.
12. **Orphaned Dish Comment** (`dish_comments/{id}` create): Referencing a non-existent `dishId` in `menu_items`.

## 3. Red Team Audit Matrix
Each collection is checked for Identity Spoofing, State Shortcutting, Resource Poisoning, Value Poisoning, Shadow Updates, Email Spoofing, PII Blanket Access, and Query Trust.
