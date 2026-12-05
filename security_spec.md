# SmartHome Desk Security Specification

## 1. Data Invariants
1. **Customer Profile Isolation**: A `users/{userId}` document may only be created by the matching authenticated user (`userId == request.auth.uid`) with `role == 'customer'`, and may only be read by that user or an active administrator.
2. **Admin Authorization Boundary**: Admin access is strictly derived from `admins/{uid}` (`active == true`) or the bootstrapped owner email with `email_verified == true`. Customers cannot create, update, or delete `admins`, `products`, `categories`, or `settings`.
3. **Catalogue Integrity**: Only active administrators may create, edit, or delete `products` and `categories`. Non-admin readers may only read products with `status == 'active'` and categories with `active == true`.
4. **Enquiry Ownership & Initial State**: Customers may only create `enquiries` with `customerId == request.auth.uid`, `status == 'New'`, `adminNotes == ''`, and server timestamps (`request.time`). Customers can only read/list their own enquiries (`resource.data.customerId == request.auth.uid`).
5. **Quotation Integrity & State Locking**: Quotations created by customers are locked to `status == 'Draft'` and must reference an existing `enquiries/{enquiryId}` owned by `request.auth.uid`. Only administrators can approve or send quotations, and customers may only transition a `'Sent to Customer'` quotation to `'Customer Accepted'` or `'Rejected'`.
6. **Strict Schema & Size Bounds**: Every document enforces exact key allowlists (`hasAll` + `hasOnly`), `isValidId` regex (`^[a-zA-Z0-9_\-]+$`), string `.size()` limits, bounded list lengths, and `request.time` timestamp validation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Role Escalation in User Registration**: `users/{uid}` create payload with `role: 'admin'`.
2. **Shadow Field Injection on Profile**: `users/{uid}` update payload adding `isAdmin: true`.
3. **Self-Promotion to Admin**: Customer calling `admins/{uid}` create with `active: true, role: 'super_admin'`.
4. **Unauthorized Product Creation**: Customer creating a document in `products/{id}`.
5. **Unauthorized Product Price Tampering**: Customer updating `price: 0` on `products/{id}`.
6. **Cross-Tenant Enquiry Read**: Customer A calling `get` or `list` on `enquiries` belonging to Customer B.
7. **Enquiry Identity Spoofing**: Customer A creating `enquiries/{id}` with `customerId: customerB_uid`.
8. **Enquiry State Shortcutting**: Customer creating `enquiries/{id}` directly with `status: 'Approved'`.
9. **Orphaned Quotation Creation**: Customer creating `quotations/{id}` referencing a non-existent or another customer's `enquiryId`.
10. **Quotation Total Tampering**: Customer updating `finalTotal: 1` on an approved/sent quotation.
11. **Document ID Poisoning**: Creating `enquiries/../../admin/hack` or a 500-character ID string.
12. **Timestamp Forgery**: Creating `enquiries/{id}` with backdated `createdAt` instead of `request.time`.
