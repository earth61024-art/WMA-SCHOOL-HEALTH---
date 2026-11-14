# Security Specification - WMA SCHOOL HEALTH Firestore Rules

## 1. Data Invariants
1. **Verified Identity Required**: Every read and write on school health data requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Ownership & Bootstrapped School Nurse Admin**:
   - The school nurse account (`earth61024@gmail.com`, verified email) acts as the bootstrapped admin.
   - Any document created must carry `ownerId == request.auth.uid` and `id == pathVariableId`.
   - `ownerId` and `createdAt` are immutable after document creation.
3. **Strict Path & Schema Validation**:
   - All path IDs match `^[a-zA-Z0-9_\\-]+$` and are at most 128 characters.
   - Every create checks `data.keys().hasAll(...) && data.keys().hasOnly(...)` to block shadow fields.
   - Every update checks `isValid[Entity](incoming())` AND `incoming().diff(existing()).affectedKeys().hasOnly([...])` to block update-gaps and value poisoning.
   - All strings have explicit `.size()` bounds matching `firebase-blueprint.json`.
   - All `createdAt` on create and `updatedAt` on create/update equal `request.time`.
   - Arrays (`symptom_category_ids`, `symptom_categories`, `first_aid_services`, `medicines_dispensed`, `additional_outcomes`) are bounded in size (`<= 30`) and validated for first-element type when non-empty.
4. **PII Isolation & Safe Queries**:
   - Student health records (`students`, `nurse_visits`) contain sensitive medical/contact PII; no blanket `isSignedIn()` reads or lists are permitted.
   - `allow list` strictly evaluates `isBootstrappedAdmin() || resource.data.ownerId == request.auth.uid` with zero `get()` or `exists()` calls.
   - Default catch-all denies all unlisted paths (`match /{document=**} { allow read, write: if false; }`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/students/std-1` with `auth == null`.
2. **Unverified Email Admin Spoof**: Write `/students/std-1` with `auth.token.email == 'earth61024@gmail.com'` and `auth.token.email_verified == false`.
3. **Cross-Owner PII Blanket Read**: User B (`uid: 'attacker'`) tries `get /students/std-1` where `ownerId == 'owner-a'`.
4. **Broad Query Scraping**: User B tries `list /nurse_visits` without filtering to `ownerId == 'attacker'`.
5. **Shadow Field Injection on Create**: Create `/students/std-x` with extra field `isAdmin: true`.
6. **Value Poisoning on Update**: Update `/nurse_visits/vis-1` setting `body_temperature: "37C"` (string instead of number) or `symptom_detail` > 2000 chars.
7. **Owner Hijacking on Update**: Update `/students/std-1` changing `ownerId` to `'attacker'`.
8. **Timestamp Forgery**: Create `/nurse_visits/vis-2` with client timestamp instead of `request.time`.
9. **ID Poisoning**: Create `/students/invalid$$id` or 500-char document ID.
10. **Unbounded Array Exhaustion**: Update `/nurse_visits/vis-1` with 100 items in `first_aid_services`.
11. **Path/Body ID Mismatch**: Create `/medicines/med-1` with body `id: 'med-999'`.
12. **Audit Log Tampering**: Attempt `update` or `delete` on `/audit_logs/log-1` (audit logs are append-only).
