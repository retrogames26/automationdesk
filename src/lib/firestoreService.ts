import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '../data/seedCatalogue';
import {
  AdminUser,
  Category,
  Enquiry,
  EnquiryStatus,
  GlobalSettings,
  Product,
  Quotation,
  QuotationStatus,
  UserProfile,
} from '../types/smarthome';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { DEFAULT_SETTINGS } from './matchingEngine';

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function fetchGlobalSettings(): Promise<GlobalSettings> {
  const path = 'settings/global';
  try {
    const snap = await getDoc(doc(db, 'settings', 'global'));
    if (snap.exists()) {
      return snap.data() as GlobalSettings;
    }
    return DEFAULT_SETTINGS;
  } catch (error) {
    // Return default settings if not yet created
    if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
      return DEFAULT_SETTINGS;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGlobalSettings(settings: Omit<GlobalSettings, 'updatedAt'>): Promise<void> {
  const path = 'settings/global';
  try {
    await setDoc(doc(db, 'settings', 'global'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchActiveCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(
      collection(db, path),
      where('active', '==', true),
      orderBy('sortOrder', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Category);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCategoriesAdmin(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Category);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCategory(
  category: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', category.id), {
        ...category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', category.id), {
        name: category.name,
        slug: category.slug,
        description: category.description,
        sortOrder: category.sortOrder,
        active: category.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchActiveProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('status', '==', 'active'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'products', product.id), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', product.id), {
        name: product.name,
        brand: product.brand,
        sku: product.sku,
        modelNumber: product.modelNumber,
        category: product.category,
        description: product.description,
        imageUrl: product.imageUrl,
        price: product.price,
        compatibleEcosystems: product.compatibleEcosystems,
        supportedFeatures: product.supportedFeatures,
        suitableRooms: product.suitableRooms,
        connectivityType: product.connectivityType,
        isAccessory: product.isAccessory,
        requiredAccessoryIds: product.requiredAccessoryIds,
        requiredAccessoryNotes: product.requiredAccessoryNotes,
        installationRequirements: product.installationRequirements,
        compatibilityLimitations: product.compatibilityLimitations,
        stockQuantity: product.stockQuantity,
        status: product.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadProductImage(productId: string, file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be 5MB or less.');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (PNG, JPG, WebP).');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `products/${productId}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

export async function bulkImportProducts(
  products: Omit<Product, 'createdAt' | 'updatedAt'>[]
): Promise<number> {
  const path = 'products';
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(500)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    let count = 0;
    const chunkSize = 200;
    for (let i = 0; i < products.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = products.slice(i, i + chunkSize);
      for (const prod of chunk) {
        const docRef = doc(db, 'products', prod.id);
        if (existingIds.has(prod.id)) {
          batch.update(docRef, {
            name: prod.name,
            brand: prod.brand,
            sku: prod.sku,
            modelNumber: prod.modelNumber,
            category: prod.category,
            description: prod.description,
            imageUrl: prod.imageUrl,
            price: prod.price,
            compatibleEcosystems: prod.compatibleEcosystems,
            supportedFeatures: prod.supportedFeatures,
            suitableRooms: prod.suitableRooms,
            connectivityType: prod.connectivityType,
            isAccessory: prod.isAccessory,
            requiredAccessoryIds: prod.requiredAccessoryIds,
            requiredAccessoryNotes: prod.requiredAccessoryNotes,
            installationRequirements: prod.installationRequirements,
            compatibilityLimitations: prod.compatibilityLimitations,
            stockQuantity: prod.stockQuantity,
            status: prod.status,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(docRef, {
            ...prod,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        count++;
      }
      await batch.commit();
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedBusinessCatalogue(): Promise<{
  categoriesSeeded: number;
  productsSeeded: number;
}> {
  try {
    const batch = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const prod of SEED_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'settings', 'global'), {
      ...DEFAULT_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      categoriesSeeded: SEED_CATEGORIES.length,
      productsSeeded: SEED_PRODUCTS.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function createCustomerEnquiry(
  enquiry: Omit<Enquiry, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `enquiries/${enquiry.id}`;
  try {
    await setDoc(doc(db, 'enquiries', enquiry.id), {
      ...enquiry,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerEnquiries(customerId: string): Promise<Enquiry[]> {
  const path = 'enquiries';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Enquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllEnquiriesAdmin(): Promise<Enquiry[]> {
  const path = 'enquiries';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Enquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateEnquiryAdmin(
  enquiryId: string,
  updates: {
    status?: EnquiryStatus;
    adminNotes?: string;
    matchedBestIds?: string[];
    matchedAccessoryIds?: string[];
    matchedAlternativeIds?: string[];
    unmatchedRequirements?: string[];
    estimatedTotal?: number;
  }
): Promise<void> {
  const path = `enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createQuotation(
  quotation: Omit<Quotation, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `quotations/${quotation.id}`;
  try {
    await setDoc(doc(db, 'quotations', quotation.id), {
      ...quotation,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerQuotations(customerId: string): Promise<Quotation[]> {
  const path = 'quotations';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Quotation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllQuotationsAdmin(): Promise<Quotation[]> {
  const path = 'quotations';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Quotation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateQuotationAdmin(
  quotationId: string,
  quotation: Partial<Omit<Quotation, 'id' | 'enquiryId' | 'customerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `quotations/${quotationId}`;
  try {
    await updateDoc(doc(db, 'quotations', quotationId), {
      ...quotation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function respondToQuotationCustomer(
  quotationId: string,
  status: Extract<QuotationStatus, 'Customer Accepted' | 'Rejected'>
): Promise<void> {
  const path = `quotations/${quotationId}`;
  try {
    await updateDoc(doc(db, 'quotations', quotationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllCustomersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAdminRecord(
  admin: Omit<AdminUser, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `admins/${admin.uid}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'admins', admin.uid), {
        ...admin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'admins', admin.uid), {
        username: admin.username,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
        active: admin.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyTs = ts as any;
  if (typeof anyTs?.toDate === 'function') {
    return anyTs.toDate().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (ts instanceof Date) {
    return ts.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  return 'Recent';
}
