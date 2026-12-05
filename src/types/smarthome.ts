export const PROPERTY_TYPES = [
  'Apartment',
  'Independent house',
  'Villa',
  'Commercial property',
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const ROOM_TYPES = [
  'Living room',
  'Bedroom',
  'Kitchen',
  'Bathroom',
  'Balcony',
  'Home theatre',
  'Garden',
  'Garage',
  'Entire home',
] as const;

export type RoomType = (typeof ROOM_TYPES)[number];

export const AUTOMATION_REQUIREMENTS = [
  'Smart lighting',
  'Smart switches',
  'Smart fans',
  'Smart AC control',
  'Smart curtains and blinds',
  'Motion sensors',
  'Door sensors',
  'Smart locks',
  'Video doorbells',
  'CCTV and security',
  'Smart TVs',
  'Home theatre automation',
  'Music and multi-room audio',
  'Smart plugs',
  'Energy monitoring',
  'Water leak detection',
  'Temperature control',
  'Centralised home automation',
  'Voice control',
  'Custom requirements',
] as const;

export type AutomationRequirement = (typeof AUTOMATION_REQUIREMENTS)[number];

export const SMART_ECOSYSTEMS = [
  'Amazon Alexa',
  'Google Home',
  'Apple Home',
  'Matter',
  'No preference',
] as const;

export type SmartEcosystem = (typeof SMART_ECOSYSTEMS)[number];

export const PRODUCT_ECOSYSTEMS = [
  'Amazon Alexa',
  'Google Home',
  'Apple Home',
  'Matter',
  'Proprietary / Local',
] as const;

export const CONNECTIVITY_PREFERENCES = [
  'Wireless',
  'Wired',
  'Hybrid / No preference',
] as const;

export type ConnectivityPreference = (typeof CONNECTIVITY_PREFERENCES)[number];

export const CONNECTIVITY_TYPES = [
  'Wi-Fi',
  'Zigbee',
  'Thread',
  'Matter over Thread',
  'Matter over Wi-Fi',
  'Z-Wave',
  'Bluetooth',
  'PoE / Wired Ethernet',
  'RS-485 / KNX Wired',
  'IR / RF',
] as const;

export type ConnectivityType = (typeof CONNECTIVITY_TYPES)[number];

export const INSTALLATION_TYPES = [
  'New installation',
  'Upgrading an existing home',
] as const;

export type InstallationType = (typeof INSTALLATION_TYPES)[number];

export const ENQUIRY_STATUSES = [
  'New',
  'Under Review',
  'Products Matched',
  'Quotation Prepared',
  'Quotation Sent',
  'Approved',
  'Rejected',
  'Completed',
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const QUOTATION_STATUSES = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Sent to Customer',
  'Customer Accepted',
  'Rejected',
] as const;

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const FIELD_LIMITS = {
  NAME_MAX: 100,
  EMAIL_MAX: 150,
  PHONE_MAX: 30,
  PRODUCT_NAME_MAX: 140,
  BRAND_MAX: 80,
  SKU_MAX: 64,
  MODEL_MAX: 80,
  CATEGORY_MAX: 80,
  DESCRIPTION_MAX: 2000,
  NOTES_MAX: 2000,
  REQUIREMENTS_TEXT_MAX: 2000,
  URL_MAX: 1000,
  SMALL_TEXT_MAX: 500,
} as const;

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  username: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin';
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  sku: string;
  modelNumber: string;
  category: string;
  description: string;
  imageUrl: string;
  price: number;
  compatibleEcosystems: string[];
  supportedFeatures: string[];
  suitableRooms: string[];
  connectivityType: string;
  isAccessory: boolean;
  requiredAccessoryIds: string[];
  requiredAccessoryNotes: string;
  installationRequirements: string;
  compatibilityLimitations: string;
  stockQuantity: number;
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoomSelection {
  room: RoomType;
  automations: string[];
}

export interface Enquiry {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  propertyType: PropertyType;
  floors: number;
  totalRooms: number;
  selectedRooms: string[];
  roomSelections: RoomSelection[];
  requestedAutomations: string[];
  budgetMin: number;
  budgetMax: number;
  preferredEcosystem: SmartEcosystem;
  connectivityPreference: ConnectivityPreference;
  installationType: InstallationType;
  additionalRequirements: string;
  matchedBestIds: string[];
  matchedAccessoryIds: string[];
  matchedAlternativeIds: string[];
  unmatchedRequirements: string[];
  estimatedTotal: number;
  status: EnquiryStatus;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuotationLineItem {
  productId: string;
  name: string;
  brand: string;
  modelNumber: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  categoryType: 'best' | 'alternative';
  compatibilityScore: number;
}

export interface QuotationAccessoryItem {
  productId: string;
  name: string;
  brand: string;
  modelNumber: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  reason: string;
}

export interface Quotation {
  id: string;
  quotationNumber: string;
  enquiryId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: QuotationLineItem[];
  accessories: QuotationAccessoryItem[];
  subtotal: number;
  installationCharge: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  finalTotal: number;
  status: QuotationStatus;
  notes: string;
  validUntil: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GlobalSettings {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  currencySymbol: string;
  currencyCode: string;
  installationFeeType: 'flat' | 'percentage' | 'per_room';
  installationFeeValue: number;
  defaultTaxRate: number;
  quotationValidityDays: number;
  quotationTerms: string;
  updatedAt?: unknown;
}

export interface CompatibilityBreakdown {
  featureMatchScore: number;
  ecosystemScore: number;
  connectivityScore: number;
  roomScore: number;
  stockAndBudgetScore: number;
  matchedFeatures: string[];
  matchedRooms: string[];
  warnings: string[];
}

export interface MatchedProductEntry {
  product: Product;
  compatibilityScore: number;
  recommendedQuantity: number;
  breakdown: CompatibilityBreakdown;
}

export interface RequiredAccessoryEntry {
  product: Product;
  recommendedQuantity: number;
  reason: string;
  requiredByProductNames: string[];
}

export interface UnmatchedRequirementEntry {
  requirement: string;
  reason: string;
}

export interface MatchingResult {
  bestMatches: MatchedProductEntry[];
  additionalAccessories: RequiredAccessoryEntry[];
  alternativeProducts: MatchedProductEntry[];
  unmatchedRequirements: UnmatchedRequirementEntry[];
  missingAccessoryWarnings: string[];
  hardwareSubtotal: number;
  accessoriesSubtotal: number;
  installationCharge: number;
  taxRate: number;
  taxAmount: number;
  estimatedFinalTotal: number;
  withinBudget: boolean;
  catalogueIsEmpty: boolean;
}
