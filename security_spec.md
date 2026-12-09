# Security Specification — «Час Пик» Hospitality Reservation System

## 1. Data Invariants
1. **Master Gate Ownership**: Every venue (`/venues/{venueId}`) is strictly owned by a single verified authenticated user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`). All subcollections (`tables`, `reservations`, `guests`, `waitlist`) verify parent venue ownership via `get()` on `get/create/update/delete` and `resource.data.ownerId == request.auth.uid` on `list`.
2. **Referential Integrity**: Every reservation and waitlist assignment must reference an existing `DiningTable` in the same venue via `exists(/databases/$(database)/documents/venues/$(venueId)/tables/$(incoming().tableId))`.
3. **Immutable Ownership & Temporal Integrity**: `ownerId`, `venueId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Terminal State Locking**: Reservations in terminal statuses (`completed`, `cancelled`, `no_show`) and Waitlist entries in terminal statuses (`seated`, `cancelled`, `expired`) cannot be mutated via `update`.
5. **Strict Key & Size Enforcement**: Every entity uses `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` per named action on update, plus explicit `.size()` and regex bounds on every string and ID.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Create**: `POST /venues/v1/reservations/r1` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` creating a venue -> `PERMISSION_DENIED`.
3. **Cross-Tenant Hijack (Identity Spoofing)**: User B attempting to create a table inside User A's venue -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Creating a reservation with an extra `isAdmin: true` or `discountOverride: 100` key -> `PERMISSION_DENIED`.
5. **Path ID Poisoning**: Creating a document with a 200-character ID or invalid characters `../admin` -> `PERMISSION_DENIED`.
6. **Denial-of-Wallet String Bloat**: Updating `notes` on a reservation with a 5,000-character payload -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Creating a reservation with a backdated client `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Owner Tampering**: Updating `ownerId` or `venueId` on an existing table -> `PERMISSION_DENIED`.
9. **Terminal State Resurrection**: Attempting to update a `completed` or `cancelled` reservation back to `confirmed` -> `PERMISSION_DENIED`.
10. **Orphaned Table Reference**: Creating a reservation pointing to a non-existent `tableId` -> `PERMISSION_DENIED`.
11. **PII Cross-Tenant Scraping (`list` / `get`)**: User B listing `/venues/venueA/guests` or `/venues/venueA/reservations` -> `PERMISSION_DENIED`.
12. **Type Poisoning on Action Update**: Updating `partySize` to a string `"four"` or `seats` to `999` -> `PERMISSION_DENIED`.
