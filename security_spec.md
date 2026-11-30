# Security Specification — FinTrack

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`private`, `accounts`, `transactions`, `budgets`, `vaults`, `subscriptions`, `splits`, `receiptItems`) strictly belongs to `{userId}` (`request.auth.uid == userId` and `incoming().uid == userId`).
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth.token.email_verified == true`.
3. **PII Isolation**: User email and tier are isolated in `/users/{userId}/private/profile`. No other document stores PII.
4. **Master Gate on Subcollections**: `splits` and `receiptItems` verify parent transaction ownership (`exists(/databases/$(database)/documents/users/$(userId)/transactions/$(transactionId))`) using `get()`/`exists()` after static validation.
5. **Temporal Integrity**: `createdAt == request.time` on create; `createdAt == existing().createdAt` and `updatedAt == request.time` on update.
6. **Bounded Arrays & Strings**: Every string checks `.size()`, every ID checks `^[a-zA-Z0-9_\-]+$`, and `tags` array is bounded to `<= 6` elements with first-element string validation when non-empty.
7. **Action-Based Updates & Strict Keys**: Every `create` checks `keys().hasAll([...]) && keys().hasOnly([...])`; every `update` uses `affectedKeys().hasOnly([...])` per action branch and calls `isValid[Entity](incoming())` first.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Read/Write**: Signed-in user `userB` attempts to read or write `/users/userA/transactions/tx1`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts to create a transaction.
3. **UID Spoofing on Create**: User `userA` creates `/users/userA/transactions/tx1` with `uid: "userB"`.
4. **Ghost/Shadow Field Injection**: User `userA` creates `/users/userA/budgets/b1` with extra undocumented field `isAdmin: true`.
5. **Immutable Field Tamper (`createdAt` / `uid`)**: User `userA` updates `/users/userA/vaults/v1` attempting to alter `uid` or `createdAt`.
6. **Client Timestamp Forgery**: User `userA` creates a transaction with a past `createdAt` instead of `request.time`.
7. **ID Poisoning (1KB ID)**: User `userA` attempts to write to `/users/userA/transactions/${'a'.repeat(500)}`.
8. **Invalid Category Enum**: User `userA` writes a transaction with `category: "CryptoScam"`.
9. **Unbounded Tag Array**: User `userA` creates a transaction with 25 tags (`tags.size() > 6`).
10. **Non-String Tag Element**: User `userA` creates a transaction with `tags: [12345]`.
11. **Orphaned Split Subcollection**: User `userA` creates a split under `/users/userA/transactions/nonexistent/splits/s1`.
12. **Negative Budget/Vault Target Poisoning**: User `userA` sets `limitAmount: -500` on a budget or `amount: -10` on a transaction.
