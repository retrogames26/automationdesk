import { Product } from '../types/smarthome';

const CSV_HEADERS = [
  'name',
  'brand',
  'sku',
  'modelNumber',
  'category',
  'price',
  'description',
  'imageUrl',
  'compatibleEcosystems',
  'supportedFeatures',
  'suitableRooms',
  'connectivityType',
  'isAccessory',
  'requiredAccessoryIds',
  'requiredAccessoryNotes',
  'installationRequirements',
  'compatibilityLimitations',
  'stockQuantity',
  'status',
] as const;

function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportProductsToCsv(products: Product[]): string {
  const rows = [CSV_HEADERS.join(',')];
  for (const p of products) {
    const line = [
      p.name,
      p.brand,
      p.sku,
      p.modelNumber,
      p.category,
      p.price,
      p.description,
      p.imageUrl,
      p.compatibleEcosystems.join('|'),
      p.supportedFeatures.join('|'),
      p.suitableRooms.join('|'),
      p.connectivityType,
      p.isAccessory ? 'true' : 'false',
      p.requiredAccessoryIds.join('|'),
      p.requiredAccessoryNotes,
      p.installationRequirements,
      p.compatibilityLimitations,
      p.stockQuantity,
      p.status,
    ]
      .map(sanitizeCsvCell)
      .join(',');
    rows.push(line);
  }
  return rows.join('\n');
}

function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(field.trim());
        field = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && nextChar === '\n') i++;
        row.push(field.trim());
        if (row.some((c) => c.length > 0)) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

export interface ParsedCsvProduct {
  name: string;
  brand: string;
  sku: string;
  modelNumber: string;
  category: string;
  price: number;
  description: string;
  imageUrl: string;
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
}

export function parseProductsCsv(csvText: string): {
  products: ParsedCsvProduct[];
  errors: string[];
} {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    return { products: [], errors: ['CSV must contain a header row and at least one product row.'] };
  }

  const header = rows[0].map((h) => h.trim());
  const indexOf = (col: string) => header.indexOf(col);

  const requiredCols = ['name', 'brand', 'sku', 'modelNumber', 'category', 'price'];
  for (const col of requiredCols) {
    if (indexOf(col) === -1) {
      return { products: [], errors: [`Missing required CSV column: ${col}`] };
    }
  }

  const products: ParsedCsvProduct[] = [];
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (col: string) => {
      const idx = indexOf(col);
      return idx >= 0 && idx < row.length ? row[idx] : '';
    };

    const name = get('name').slice(0, 140);
    const brand = get('brand').slice(0, 80);
    const sku = get('sku').slice(0, 64);
    const modelNumber = get('modelNumber').slice(0, 80);
    const category = get('category').slice(0, 80);
    const price = Number(get('price'));

    if (!name || !brand || !sku || !category || Number.isNaN(price) || price < 0) {
      errors.push(`Row ${r + 1}: invalid name, brand, sku, category, or price.`);
      continue;
    }

    const splitPipe = (val: string, max: number) =>
      val
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, max);

    products.push({
      name,
      brand,
      sku,
      modelNumber: modelNumber || sku,
      category,
      price,
      description: get('description').slice(0, 2000),
      imageUrl: get('imageUrl').slice(0, 1000),
      compatibleEcosystems: splitPipe(get('compatibleEcosystems'), 10),
      supportedFeatures: splitPipe(get('supportedFeatures'), 25),
      suitableRooms: splitPipe(get('suitableRooms'), 15),
      connectivityType: get('connectivityType').slice(0, 60) || 'Wi-Fi',
      isAccessory: get('isAccessory').toLowerCase() === 'true',
      requiredAccessoryIds: splitPipe(get('requiredAccessoryIds'), 10),
      requiredAccessoryNotes: get('requiredAccessoryNotes').slice(0, 500),
      installationRequirements: get('installationRequirements').slice(0, 500),
      compatibilityLimitations: get('compatibilityLimitations').slice(0, 500),
      stockQuantity: Math.max(0, Math.floor(Number(get('stockQuantity')) || 0)),
      status: get('status') === 'inactive' ? 'inactive' : 'active',
    });
  }

  return { products, errors };
}
