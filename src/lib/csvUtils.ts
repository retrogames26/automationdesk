import { Product } from '../types/smarthome';

export const CSV_HEADERS = [
  'id',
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

const CSV_HEADER_ALIASES: Record<string, string[]> = {
  id: ['id', 'productid', 'pid', 'itemid'],
  name: ['name', 'productname', 'product', 'title', 'itemname'],
  brand: [
    'brand',
    'brandname',
    'brands',
    'examplebrands',
    'examplebrand',
    'compatiblebrands',
    'manufacturer',
    'make',
    'vendor',
  ],
  sku: ['sku', 'productcode', 'code', 'itemcode'],
  modelNumber: ['modelnumber', 'model', 'modelno', 'partnumber'],
  category: ['category', 'productcategory', 'type', 'group', 'section'],
  price: ['price', 'unitprice', 'mrp', 'cost', 'rate'],
  description: ['description', 'desc', 'details', 'summary'],
  imageUrl: ['imageurl', 'image', 'img', 'photourl'],
  compatibleEcosystems: [
    'compatibleecosystems',
    'ecosystems',
    'ecosystem',
    'compatibility',
    'platform',
    'platforms',
  ],
  supportedFeatures: [
    'supportedfeatures',
    'features',
    'automationfeatures',
    'capabilities',
    'automation',
  ],
  suitableRooms: ['suitablerooms', 'rooms', 'room', 'locations'],
  connectivityType: [
    'connectivitytype',
    'connectivity',
    'protocol',
    'wirelessprotocol',
    'network',
  ],
  isAccessory: ['isaccessory', 'accessory', 'ishub', 'hub'],
  requiredAccessoryIds: [
    'requiredaccessoryids',
    'requiredaccessories',
    'accessories',
    'requiredhub',
    'dependencies',
  ],
  requiredAccessoryNotes: ['requiredaccessorynotes', 'accessorynotes', 'hubnotes'],
  installationRequirements: [
    'installationrequirements',
    'installation',
    'wiring',
    'installnotes',
  ],
  compatibilityLimitations: [
    'compatibilitylimitations',
    'limitations',
    'constraints',
    'restrictions',
  ],
  stockQuantity: ['stockquantity', 'stock', 'qty', 'quantity', 'inventory'],
  status: ['status', 'active'],
};

function normalizeCsvHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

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
      p.id,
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

export function downloadSampleCsvTemplate(): void {
  const sampleProducts: Product[] = [
    {
      id: 'PRD-001',
      name: 'Aqara Smart Hub M3',
      brand: 'Aqara',
      sku: 'AQ-HUB-M3',
      modelNumber: 'HM-G01D',
      category: 'Networking',
      price: 12990,
      description: 'Central Matter & Zigbee 3.0 controller for local scenes.',
      imageUrl: '',
      compatibleEcosystems: ['Amazon Alexa', 'Google Home', 'Apple Home', 'Matter'],
      supportedFeatures: ['Centralised home automation', 'Voice control'],
      suitableRooms: ['Entire home'],
      connectivityType: 'Matter over Thread',
      isAccessory: true,
      requiredAccessoryIds: [],
      requiredAccessoryNotes: '',
      installationRequirements: 'Requires Ethernet or Wi-Fi connection.',
      compatibilityLimitations: 'IR requires line-of-sight.',
      stockQuantity: 20,
      status: 'active',
    },
    {
      id: 'PRD-002',
      name: 'Schneider Wiser 4-Gang Smart Switch',
      brand: 'Schneider Electric',
      sku: 'SE-WISER-4G',
      modelNumber: 'E8334W_WE',
      category: 'Lighting',
      price: 6850,
      description: '4-gang capacitive glass smart wall switch.',
      imageUrl: '',
      compatibleEcosystems: ['Amazon Alexa', 'Google Home', 'Matter'],
      supportedFeatures: ['Smart switches', 'Smart lighting'],
      suitableRooms: ['Living room', 'Bedroom'],
      connectivityType: 'Zigbee',
      isAccessory: false,
      requiredAccessoryIds: ['PRD-001'],
      requiredAccessoryNotes: 'Requires Zigbee/Matter hub for app and scene control.',
      installationRequirements: 'Requires neutral wire in wall box.',
      compatibilityLimitations: 'No native Apple Home without Matter bridge.',
      stockQuantity: 35,
      status: 'active',
    },
  ];

  const csv = exportProductsToCsv(sampleProducts);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'smarthome-desk-csv-template.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function parseCsvLines(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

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
  id?: string;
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
    return {
      products: [],
      errors: ['CSV must contain a header row and at least one product row.'],
    };
  }

  const colIndexByField = new Map<string, number>();
  rows[0].forEach((rawHeader, idx) => {
    const norm = normalizeCsvHeader(rawHeader);
    let matched = false;
    for (const [field, aliases] of Object.entries(CSV_HEADER_ALIASES)) {
      if (aliases.includes(norm) && !colIndexByField.has(field)) {
        colIndexByField.set(field, idx);
        matched = true;
        break;
      }
    }
    // Handle PDF-converted spreadsheets where the 2nd column header is also "Product"
    if (!matched && norm === 'product' && colIndexByField.has('name') && !colIndexByField.has('brand')) {
      colIndexByField.set('brand', idx);
    }
  });

  if (!colIndexByField.has('name')) {
    return {
      products: [],
      errors: ['Missing required CSV column: name (or "Product Name").'],
    };
  }

  const products: ParsedCsvProduct[] = [];
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (field: string): string => {
      const idx = colIndexByField.get(field);
      return idx !== undefined && idx >= 0 && idx < row.length ? row[idx].trim() : '';
    };

    const name = get('name').slice(0, 140);
    if (!name) {
      errors.push(`Row ${r + 1}: missing product name.`);
      continue;
    }

    const rawId = get('id')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 128);
    const brand = (get('brand') || 'Unbranded').slice(0, 80);
    const sku = (
      get('sku') ||
      `SKU-${String(r).padStart(3, '0')}-${name.slice(0, 5).toUpperCase().replace(/[^A-Z0-9]/g, '')}`
    ).slice(0, 64);
    const modelNumber = (get('modelNumber') || sku).slice(0, 80);
    const category = (get('category') || 'Lighting').slice(0, 80);
    const rawPriceStr = get('price').replace(/[^0-9.]/g, '');
    const price = rawPriceStr ? Number(rawPriceStr) : 0;

    if (Number.isNaN(price) || price < 0) {
      errors.push(`Row ${r + 1} (${name}): invalid price value.`);
      continue;
    }

    const splitList = (val: string, max: number) =>
      val
        .split(/[|;,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, max);

    const ecosystems = splitList(get('compatibleEcosystems'), 10);
    const rooms = splitList(get('suitableRooms'), 15);
    const isAccRaw = get('isAccessory').toLowerCase();
    const stockStr = get('stockQuantity').replace(/[^0-9]/g, '');
    const statusRaw = get('status').toLowerCase();

    products.push({
      id: rawId || undefined,
      name,
      brand,
      sku,
      modelNumber,
      category,
      price,
      description: get('description').slice(0, 2000),
      imageUrl: get('imageUrl').slice(0, 1000),
      compatibleEcosystems: ecosystems.length > 0 ? ecosystems : ['Proprietary / Local'],
      supportedFeatures: splitList(get('supportedFeatures'), 25),
      suitableRooms: rooms.length > 0 ? rooms : ['Entire home'],
      connectivityType: get('connectivityType').slice(0, 60) || 'Wi-Fi',
      isAccessory: isAccRaw === 'true' || isAccRaw === 'yes' || isAccRaw === '1',
      requiredAccessoryIds: splitList(get('requiredAccessoryIds'), 10),
      requiredAccessoryNotes: get('requiredAccessoryNotes').slice(0, 500),
      installationRequirements: get('installationRequirements').slice(0, 500),
      compatibilityLimitations: get('compatibilityLimitations').slice(0, 500),
      stockQuantity: stockStr ? Math.max(0, parseInt(stockStr, 10)) : 10,
      status: statusRaw === 'inactive' || statusRaw === 'false' || statusRaw === 'no' ? 'inactive' : 'active',
    });
  }

  return { products, errors };
}
