import ExcelJS from 'exceljs';
import { Product } from '../types/smarthome';

const XLSX_COLUMNS: { header: string; key: keyof Product | string; width: number }[] = [
  { header: 'name', key: 'name', width: 34 },
  { header: 'brand', key: 'brand', width: 18 },
  { header: 'sku', key: 'sku', width: 16 },
  { header: 'modelNumber', key: 'modelNumber', width: 18 },
  { header: 'category', key: 'category', width: 16 },
  { header: 'price', key: 'price', width: 12 },
  { header: 'description', key: 'description', width: 42 },
  { header: 'compatibleEcosystems', key: 'compatibleEcosystems', width: 32 },
  { header: 'supportedFeatures', key: 'supportedFeatures', width: 36 },
  { header: 'suitableRooms', key: 'suitableRooms', width: 28 },
  { header: 'connectivityType', key: 'connectivityType', width: 22 },
  { header: 'isAccessory', key: 'isAccessory', width: 13 },
  { header: 'requiredAccessoryIds', key: 'requiredAccessoryIds', width: 24 },
  { header: 'requiredAccessoryNotes', key: 'requiredAccessoryNotes', width: 34 },
  { header: 'installationRequirements', key: 'installationRequirements', width: 34 },
  { header: 'compatibilityLimitations', key: 'compatibilityLimitations', width: 34 },
  { header: 'stockQuantity', key: 'stockQuantity', width: 14 },
  { header: 'status', key: 'status', width: 12 },
  { header: 'imageUrl', key: 'imageUrl', width: 28 },
  { header: 'id', key: 'id', width: 24 },
];

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function splitListValue(val: string, max: number): string[] {
  return val
    .split(/[|;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

function cellToString(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return '';
  if (typeof cellValue === 'object') {
    if ('text' in cellValue && typeof cellValue.text === 'string') {
      return cellValue.text;
    }
    if ('result' in cellValue && cellValue.result !== undefined) {
      return String(cellValue.result);
    }
    if ('richText' in cellValue && Array.isArray(cellValue.richText)) {
      return cellValue.richText.map((r) => r.text).join('');
    }
  }
  return String(cellValue).trim();
}

const HEADER_ALIASES: Record<string, string[]> = {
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

export interface XlsxParseResult {
  products: Omit<Product, 'createdAt' | 'updatedAt'>[];
  errors: string[];
  sheetName: string;
  hasIdColumn: boolean;
}

export async function parseProductsXlsx(buffer: ArrayBuffer): Promise<XlsxParseResult> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return {
      products: [],
      errors: ['No worksheet found inside the uploaded XLSX file.'],
      sheetName: '',
      hasIdColumn: false,
    };
  }

  const headerRow = worksheet.getRow(1);
  const colIndexByField = new Map<string, number>();

  headerRow.eachCell((cell, colNumber) => {
    const norm = normalizeHeader(cellToString(cell.value));
    let matched = false;
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.includes(norm) && !colIndexByField.has(field)) {
        colIndexByField.set(field, colNumber);
        matched = true;
        break;
      }
    }
    if (!matched && norm === 'product' && colIndexByField.has('name') && !colIndexByField.has('brand')) {
      colIndexByField.set('brand', colNumber);
    }
  });

  if (!colIndexByField.has('name')) {
    return {
      products: [],
      errors: [
        'Missing a "name" or "Product Name" column in row 1 of the spreadsheet.',
      ],
      sheetName: worksheet.name,
      hasIdColumn: colIndexByField.has('id'),
    };
  }

  const products: Omit<Product, 'createdAt' | 'updatedAt'>[] = [];
  const errors: string[] = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const getField = (field: string): string => {
      const colIdx = colIndexByField.get(field);
      if (!colIdx) return '';
      return cellToString(row.getCell(colIdx).value);
    };

    const rawName = getField('name').slice(0, 140);
    if (!rawName) return; // skip blank rows

    const rawBrand = (getField('brand') || 'Unbranded').slice(0, 80);
    const rawSku = (
      getField('sku') || `SKU-${String(rowNumber - 1).padStart(3, '0')}-${rawName.slice(0, 5).toUpperCase().replace(/[^A-Z0-9]/g, '')}`
    ).slice(0, 64);
    const rawModel = (getField('modelNumber') || rawSku).slice(0, 80);
    const rawCategory = (getField('category') || 'Lighting').slice(0, 80);
    const rawPriceStr = getField('price').replace(/[^0-9.]/g, '');
    const parsedPrice = rawPriceStr ? Number(rawPriceStr) : 0;

    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      errors.push(`Row ${rowNumber} (${rawName}): invalid price value.`);
      return;
    }

    const rawId = getField('id')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 128);
    const id =
      rawId ||
      `PRD-${String(rowNumber - 1).padStart(3, '0')}`;

    const ecosystems = splitListValue(getField('compatibleEcosystems'), 10);
    const features = splitListValue(getField('supportedFeatures'), 25);
    const rooms = splitListValue(getField('suitableRooms'), 15);
    const requiredAcc = splitListValue(getField('requiredAccessoryIds'), 10);

    const isAccessoryStr = getField('isAccessory').toLowerCase();
    const isAccessory =
      isAccessoryStr === 'true' ||
      isAccessoryStr === 'yes' ||
      isAccessoryStr === '1';

    const stockStr = getField('stockQuantity').replace(/[^0-9]/g, '');
    const stockQuantity = stockStr ? Math.max(0, parseInt(stockStr, 10)) : 10;

    const statusRaw = getField('status').toLowerCase();
    const status: 'active' | 'inactive' =
      statusRaw === 'inactive' || statusRaw === 'false' || statusRaw === 'no'
        ? 'inactive'
        : 'active';

    products.push({
      id,
      name: rawName,
      brand: rawBrand,
      sku: rawSku,
      modelNumber: rawModel,
      category: rawCategory,
      description: getField('description').slice(0, 2000),
      imageUrl: getField('imageUrl').slice(0, 1000),
      price: parsedPrice,
      compatibleEcosystems: ecosystems.length > 0 ? ecosystems : ['Proprietary / Local'],
      supportedFeatures: features,
      suitableRooms: rooms.length > 0 ? rooms : ['Entire home'],
      connectivityType: (getField('connectivityType') || 'Wi-Fi').slice(0, 60),
      isAccessory,
      requiredAccessoryIds: requiredAcc,
      requiredAccessoryNotes: getField('requiredAccessoryNotes').slice(0, 500),
      installationRequirements: getField('installationRequirements').slice(0, 500),
      compatibilityLimitations: getField('compatibilityLimitations').slice(0, 500),
      stockQuantity,
      status,
    });
  });

  return { products, errors, sheetName: worksheet.name, hasIdColumn: colIndexByField.has('id') };
}

export async function exportProductsToXlsx(
  products: Product[],
  filename = `smarthome-desk-products-${new Date().toISOString().slice(0, 10)}.xlsx`
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Products');
  sheet.columns = XLSX_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };

  for (const p of products) {
    sheet.addRow({
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      modelNumber: p.modelNumber,
      category: p.category,
      price: p.price,
      description: p.description,
      compatibleEcosystems: p.compatibleEcosystems.join(' | '),
      supportedFeatures: p.supportedFeatures.join(' | '),
      suitableRooms: p.suitableRooms.join(' | '),
      connectivityType: p.connectivityType,
      isAccessory: p.isAccessory ? 'true' : 'false',
      requiredAccessoryIds: p.requiredAccessoryIds.join(' | '),
      requiredAccessoryNotes: p.requiredAccessoryNotes,
      installationRequirements: p.installationRequirements,
      compatibilityLimitations: p.compatibilityLimitations,
      stockQuantity: p.stockQuantity,
      status: p.status,
      imageUrl: p.imageUrl,
      id: p.id,
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function downloadSampleXlsxTemplate(): Promise<void> {
  const sampleProducts: Product[] = [
    {
      id: 'sample_hub',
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
      id: 'sample_switch',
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
      requiredAccessoryIds: ['AQ-HUB-M3'],
      requiredAccessoryNotes: 'Requires Zigbee/Matter hub for app and scene control.',
      installationRequirements: 'Requires neutral wire in wall box.',
      compatibilityLimitations: 'No native Apple Home without Matter bridge.',
      stockQuantity: 35,
      status: 'active',
    },
  ];

  await exportProductsToXlsx(sampleProducts, 'smarthome-desk-xlsx-template.xlsx');
}
