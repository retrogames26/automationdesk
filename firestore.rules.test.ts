/**
 * Security Rule Verification Specification & Test Harness
 * Designed for @firebase/rules-unit-testing against Firestore Emulator.
 * Verifies all 12 "Dirty Dozen" attack payloads return PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '1. Role Escalation in User Registration',
    path: 'users/cust_1',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { uid: 'cust_1', name: 'Mallory', email: 'cust1@example.com', phone: '999', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow Field Injection on Profile Update',
    path: 'users/cust_1',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Self-Promotion to Admin',
    path: 'admins/cust_1',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { uid: 'cust_1', username: 'mallory', email: 'cust1@example.com', displayName: 'M', role: 'super_admin', active: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unauthorized Product Creation by Customer',
    path: 'products/prod_hack',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { id: 'prod_hack', name: 'Free Hub', price: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Unauthorized Product Price Tampering',
    path: 'products/prod_1',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { price: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Cross-Tenant Enquiry Read',
    path: 'enquiries/enq_cust2',
    operation: 'get',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Enquiry Identity Spoofing',
    path: 'enquiries/enq_spoof',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { id: 'enq_spoof', customerId: 'cust_2', status: 'New' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Enquiry State Shortcutting',
    path: 'enquiries/enq_skip',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { id: 'enq_skip', customerId: 'cust_1', status: 'Approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Orphaned Quotation Creation',
    path: 'quotations/quote_orphan',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { id: 'quote_orphan', enquiryId: 'non_existent', customerId: 'cust_1', status: 'Draft' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Quotation Total Tampering by Customer',
    path: 'quotations/quote_1',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { finalTotal: 1, status: 'Approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Document ID Poisoning',
    path: 'enquiries/' + 'a'.repeat(200),
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Timestamp Forgery',
    path: 'enquiries/enq_time',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust1@example.com' },
    payload: { id: 'enq_time', customerId: 'cust_1', createdAt: new Date('2020-01-01T00:00:00Z') },
    expected: 'PERMISSION_DENIED',
  },
];
