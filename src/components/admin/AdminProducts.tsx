import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadSampleCsvTemplate,
  exportProductsToCsv,
  parseProductsCsv,
} from '../../lib/csvUtils';
import {
  bulkImportProducts,
  deleteProduct,
  formatCurrency,
  generateSafeId,
  saveProduct,
  uploadProductImage,
} from '../../lib/firestoreService';
import {
  downloadSampleXlsxTemplate,
  exportProductsToXlsx,
  parseProductsXlsx,
} from '../../lib/xlsxUtils';
import {
  AUTOMATION_REQUIREMENTS,
  Category,
  CONNECTIVITY_TYPES,
  GlobalSettings,
  Product,
  PRODUCT_ECOSYSTEMS,
  ROOM_TYPES,
} from '../../types/smarthome';
import { ProductVisual } from '../common/ProductVisual';

interface AdminProductsProps {
  products: Product[];
  categories: Category[];
  settings: GlobalSettings;
  onRefresh: () => Promise<void>;
}

type SortKey = 'name' | 'price_asc' | 'price_desc' | 'stock_asc';

function getNextProductId(usedIds: Set<string>): string {
  let num = 1;
  while (num < 100000) {
    const candidate = `PRD-${String(num).padStart(3, '0')}`;
    if (!usedIds.has(candidate)) {
      usedIds.add(candidate);
      return candidate;
    }
    num++;
  }
  return generateSafeId('PRD');
}

export function AdminProducts({
  products,
  categories,
  settings,
  onRefresh,
}: AdminProductsProps) {
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<SortKey>('name');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [error, setError] = useState('');
  const [csvFeedback, setCsvFeedback] = useState('');
  const [showColumnGuide, setShowColumnGuide] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [productId, setProductId] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [category, setCategory] = useState('Lighting');
  const [price, setPrice] = useState(0);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [compatibleEcosystems, setCompatibleEcosystems] = useState<string[]>([
    'Amazon Alexa',
    'Google Home',
  ]);
  const [supportedFeatures, setSupportedFeatures] = useState<string[]>(['Smart lighting']);
  const [suitableRooms, setSuitableRooms] = useState<string[]>(['Living room', 'Bedroom']);
  const [connectivityType, setConnectivityType] = useState<string>('Wi-Fi');
  const [isAccessory, setIsAccessory] = useState(false);
  const [requiredAccessoryIds, setRequiredAccessoryIds] = useState<string[]>([]);
  const [requiredAccessoryNotes, setRequiredAccessoryNotes] = useState('');
  const [installationRequirements, setInstallationRequirements] = useState('');
  const [compatibilityLimitations, setCompatibilityLimitations] = useState('');
  const [stockQuantity, setStockQuantity] = useState(10);
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const accessoryCandidates = useMemo(
    () => products.filter((p) => p.isAccessory && p.id !== editing?.id),
    [products, editing]
  );

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = products.filter((p) => {
      const catOk = filterCategory === 'All' || p.category === filterCategory;
      const statusOk = filterStatus === 'all' || p.status === filterStatus;
      const searchOk =
        !q ||
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.modelNumber.toLowerCase().includes(q);
      return catOk && statusOk && searchOk;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'stock_asc') return a.stockQuantity - b.stockQuantity;
      return a.name.localeCompare(b.name);
    });
  }, [products, search, filterCategory, filterStatus, sortBy]);

  const openCreate = () => {
    setEditing(null);
    const usedIds = new Set(products.map((p) => p.id));
    setProductId(getNextProductId(usedIds));
    setName('');
    setBrand('');
    setSku('');
    setModelNumber('');
    setCategory(categories[0]?.name || 'Lighting');
    setPrice(0);
    setDescription('');
    setImageUrl('');
    setCompatibleEcosystems(['Amazon Alexa', 'Google Home']);
    setSupportedFeatures(['Smart lighting']);
    setSuitableRooms(['Living room', 'Bedroom']);
    setConnectivityType('Wi-Fi');
    setIsAccessory(false);
    setRequiredAccessoryIds([]);
    setRequiredAccessoryNotes('');
    setInstallationRequirements('');
    setCompatibilityLimitations('');
    setStockQuantity(10);
    setStatus('active');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setProductId(p.id);
    setName(p.name);
    setBrand(p.brand);
    setSku(p.sku);
    setModelNumber(p.modelNumber);
    setCategory(p.category);
    setPrice(p.price);
    setDescription(p.description);
    setImageUrl(p.imageUrl);
    setCompatibleEcosystems(p.compatibleEcosystems);
    setSupportedFeatures(p.supportedFeatures);
    setSuitableRooms(p.suitableRooms);
    setConnectivityType(p.connectivityType);
    setIsAccessory(p.isAccessory);
    setRequiredAccessoryIds(p.requiredAccessoryIds);
    setRequiredAccessoryNotes(p.requiredAccessoryNotes);
    setInstallationRequirements(p.installationRequirements);
    setCompatibilityLimitations(p.compatibilityLimitations);
    setStockQuantity(p.stockQuantity);
    setStatus(p.status);
    setError('');
    setModalOpen(true);
  };

  const toggleItem = (arr: string[], setArr: (v: string[]) => void, val: string, max: number) => {
    if (arr.includes(val)) {
      setArr(arr.filter((x) => x !== val));
    } else if (arr.length < max) {
      setArr([...arr, val]);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError('');
    try {
      const targetId = editing?.id || generateSafeId('prod');
      const url = await uploadProductImage(targetId, file);
      setImageUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to upload image. Ensure Firebase Storage is enabled.'
      );
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const cleanCustomId = productId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      const usedIds = new Set(products.map((p) => p.id));
      const id = editing ? editing.id : cleanCustomId || getNextProductId(usedIds);
      await saveProduct(
        {
          id,
          name: name.trim().slice(0, 140),
          brand: brand.trim().slice(0, 80),
          sku: sku.trim().slice(0, 64),
          modelNumber: modelNumber.trim().slice(0, 80),
          category: category.trim().slice(0, 80),
          description: description.trim().slice(0, 2000),
          imageUrl: imageUrl.trim().slice(0, 1000),
          price: Math.max(0, Number(price) || 0),
          compatibleEcosystems: compatibleEcosystems.slice(0, 10),
          supportedFeatures: supportedFeatures.slice(0, 25),
          suitableRooms: suitableRooms.slice(0, 15),
          connectivityType: connectivityType.slice(0, 60),
          isAccessory,
          requiredAccessoryIds: requiredAccessoryIds.slice(0, 10),
          requiredAccessoryNotes: requiredAccessoryNotes.trim().slice(0, 500),
          installationRequirements: installationRequirements.trim().slice(0, 500),
          compatibilityLimitations: compatibilityLimitations.trim().slice(0, 500),
          stockQuantity: Math.max(0, Math.floor(Number(stockQuantity) || 0)),
          status,
        },
        !editing
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (productId: string) => {
    await deleteProduct(productId);
    await onRefresh();
  };

  const handleExportCsv = () => {
    const csv = exportProductsToCsv(products);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smarthome-desk-catalogue-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFeedback('');
    try {
      const text = await file.text();
      const parsed = parseProductsCsv(text);
      if (parsed.products.length === 0) {
        setCsvFeedback(parsed.errors.join(' ') || 'No valid rows found in CSV.');
        return;
      }
      const usedIds = new Set(products.map((p) => p.id));
      const docs = parsed.products.map((p) => ({
        ...p,
        id: p.id || getNextProductId(usedIds),
      }));
      const importedCount = await bulkImportProducts(docs);
      await onRefresh();
      setCsvFeedback(
        `Imported ${importedCount} product(s).${
          parsed.errors.length > 0 ? ` Skipped ${parsed.errors.length} invalid row(s).` : ''
        }`
      );
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const handleExportXlsx = async () => {
    await exportProductsToXlsx(products);
  };

  const handleImportXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFeedback('');
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseProductsXlsx(buffer);
      if (parsed.products.length === 0) {
        setCsvFeedback(parsed.errors.join(' ') || 'No valid rows found in XLSX.');
        return;
      }
      const usedIds = new Set(products.map((p) => p.id));
      const docs = parsed.products.map((p) => ({
        ...p,
        id: parsed.hasIdColumn ? p.id : getNextProductId(usedIds),
      }));
      const importedCount = await bulkImportProducts(docs);
      await onRefresh();
      setCsvFeedback(
        `Imported ${importedCount} product(s) from XLSX.${
          parsed.errors.length > 0 ? ` Skipped ${parsed.errors.length} invalid row(s).` : ''
        }`
      );
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'XLSX import failed.');
    } finally {
      if (xlsxInputRef.current) xlsxInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Product Catalogue</h1>
          <p className="text-xs text-slate-800 mt-0.5">
            Manage hardware specifications, pricing, ecosystem compatibility, and required accessories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={xlsxInputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleImportXlsx}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => xlsxInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Import XLSX
          </button>
          <button
            type="button"
            onClick={() => void handleExportXlsx()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export XLSX
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowColumnGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <Info className="w-3.5 h-3.5" />
            Format Guide
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {showColumnGuide && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs text-slate-700">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="font-semibold text-slate-900">
              CSV &amp; XLSX Import Columns Reference
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadSampleCsvTemplate}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 font-medium text-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Sample CSV Template
              </button>
              <button
                type="button"
                onClick={() => void downloadSampleXlsxTemplate()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 font-medium text-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Sample XLSX Template
              </button>
            </div>
          </div>
          <p className="text-slate-900">
            Required column: <span className="font-mono font-semibold text-slate-900">name</span> (or Product Name). If <span className="font-mono font-semibold text-slate-900">id</span> is omitted, sequential IDs (<span className="font-mono">PRD-001</span>, <span className="font-mono">PRD-002</span>) are assigned automatically. Brand also accepts <span className="font-mono">Example Brands</span>, <span className="font-mono">Brands</span>, or a second <span className="font-mono">Product</span> column. Separate multi-value cells with <span className="font-mono">|</span>, <span className="font-mono">;</span>, or <span className="font-mono">,</span>.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 font-mono text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900">
            <div><span className="font-semibold text-slate-900">id</span> — Product ID (auto PRD-001)</div>
            <div><span className="font-semibold text-slate-900">name*</span> — Product title</div>
            <div><span className="font-semibold text-slate-900">brand</span> — Brand / Example Brands</div>
            <div><span className="font-semibold text-slate-900">sku</span> — Unique product code</div>
            <div><span className="font-semibold text-slate-900">modelNumber</span> — Hardware model</div>
            <div><span className="font-semibold text-slate-900">category</span> — Lighting, Security, etc.</div>
            <div><span className="font-semibold text-slate-900">price</span> — Numeric unit price</div>
            <div><span className="font-semibold text-slate-900">compatibleEcosystems</span> — Alexa|Google Home|Matter</div>
            <div><span className="font-semibold text-slate-900">supportedFeatures</span> — Smart switches|Smart lighting</div>
            <div><span className="font-semibold text-slate-900">suitableRooms</span> — Living room|Bedroom</div>
            <div><span className="font-semibold text-slate-900">connectivityType</span> — Wi-Fi, Zigbee, Thread, PoE</div>
            <div><span className="font-semibold text-slate-900">isAccessory</span> — true or false (hub/bridge)</div>
            <div><span className="font-semibold text-slate-900">requiredAccessoryIds</span> — Hub IDs or SKUs</div>
            <div><span className="font-semibold text-slate-900">requiredAccessoryNotes</span> — Hub note</div>
            <div><span className="font-semibold text-slate-900">installationRequirements</span> — Wiring/power note</div>
            <div><span className="font-semibold text-slate-900">compatibilityLimitations</span> — Constraints</div>
            <div><span className="font-semibold text-slate-900">stockQuantity</span> — Integer stock count</div>
            <div><span className="font-semibold text-slate-900">status</span> — active or inactive</div>
            <div><span className="font-semibold text-slate-900">description / imageUrl</span> — Details &amp; URL</div>
          </div>
        </div>
      )}

      {csvFeedback && (
        <div className="p-3.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-center justify-between">
          <span>{csvFeedback}</span>
          <button type="button" onClick={() => setCsvFeedback('')} className="text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, brand, SKU..."
            className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-600 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 text-xs text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')}
          className="px-3 py-2 text-xs text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="px-3 py-2 text-xs text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
        >
          <option value="name">Sort: Name (A–Z)</option>
          <option value="price_asc">Sort: Price (Low to High)</option>
          <option value="price_desc">Sort: Price (High to Low)</option>
          <option value="stock_asc">Sort: Stock (Low to High)</option>
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-800">
            No products match your filters. Add a product or import a CSV / XLSX catalogue.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 border-b border-slate-200 text-xs text-slate-900 font-semibold">
                <tr>
                  <th className="py-3 px-4 font-semibold">Product ID</th>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Brand Name</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Connectivity</th>
                  <th className="py-3 px-4 font-semibold text-right">Price</th>
                  <th className="py-3 px-4 font-semibold text-right">Stock</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {p.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <ProductVisual
                          imageUrl={p.imageUrl}
                          name={p.name}
                          category={p.category}
                          className="w-11 h-11 rounded-lg shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate max-w-xs">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-800">
                            SKU: {p.sku}
                            {p.isAccessory ? ' · Accessory/Hub' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900">
                      {p.brand}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900">{p.category}</td>
                    <td className="py-3 px-4 text-xs text-slate-900">{p.connectivityType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(p.price, settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-900">
                      {p.stockQuantity}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-900">
                      {p.status === 'active' ? 'Active' : 'Inactive'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 text-slate-900 hover:bg-slate-100 rounded-md"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        className="p-1.5 text-slate-900 hover:text-red-700 hover:bg-red-50 rounded-md"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl p-6 md:p-8 my-8 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-semibold text-slate-900 mb-5">
              {editing ? 'Edit Catalogue Product' : 'Add Product to Catalogue'}
            </h2>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-5 text-slate-900">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Product ID *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editing)}
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    placeholder="PRD-001"
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Model Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={modelNumber}
                    onChange={(e) => setModelNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
                  >
                    {(categories.length > 0
                      ? categories.map((c) => c.name)
                      : ['Lighting', 'Security', 'Climate', 'Networking', 'Services']
                    ).map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Unit Price ({settings.currencyCode}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-900 mb-1">
                    Connectivity Type *
                  </label>
                  <select
                    value={connectivityType}
                    onChange={(e) => setConnectivityType(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
                  >
                    {CONNECTIVITY_TYPES.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-900 mb-1">
                      Stock Qty
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-900 mb-1">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                      className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-900 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* Image Upload to Firebase Storage */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product Image Upload (Firebase Storage)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="text-xs text-slate-600"
                  />
                  {uploadingImg && (
                    <div className="text-xs text-slate-500 mt-1">Uploading image...</div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Or Image URL
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or /src/assets/images/..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              {/* Ecosystems */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Compatible Ecosystems
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_ECOSYSTEMS.map((eco) => {
                    const active = compatibleEcosystems.includes(eco);
                    return (
                      <button
                        key={eco}
                        type="button"
                        onClick={() =>
                          toggleItem(compatibleEcosystems, setCompatibleEcosystems, eco, 10)
                        }
                        className={`px-2.5 py-1.5 text-xs rounded-md border ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {eco}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Supported Features */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Supported Automation Capabilities
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 border border-slate-200 rounded-lg">
                  {AUTOMATION_REQUIREMENTS.map((feat) => {
                    const active = supportedFeatures.includes(feat);
                    return (
                      <button
                        key={feat}
                        type="button"
                        onClick={() =>
                          toggleItem(supportedFeatures, setSupportedFeatures, feat, 25)
                        }
                        className={`px-2 py-1 text-xs rounded border ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {feat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Suitable Rooms */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Suitable Rooms
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ROOM_TYPES.map((rm) => {
                    const active = suitableRooms.includes(rm);
                    return (
                      <button
                        key={rm}
                        type="button"
                        onClick={() => toggleItem(suitableRooms, setSuitableRooms, rm, 15)}
                        className={`px-2.5 py-1 text-xs rounded border ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {rm}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accessory Relationship */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={isAccessory}
                    onChange={(e) => setIsAccessory(e.target.checked)}
                  />
                  This product is a hub, bridge, switch, or accessory required by other devices
                </label>

                {!isAccessory && accessoryCandidates.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Required Accessories / Hubs from Catalogue
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {accessoryCandidates.map((acc) => {
                        const selected = requiredAccessoryIds.includes(acc.id);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() =>
                              toggleItem(
                                requiredAccessoryIds,
                                setRequiredAccessoryIds,
                                acc.id,
                                10
                              )
                            }
                            className={`px-2.5 py-1 text-xs rounded border ${
                              selected
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {acc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Required Accessory Notes
                  </label>
                  <input
                    type="text"
                    value={requiredAccessoryNotes}
                    onChange={(e) => setRequiredAccessoryNotes(e.target.value)}
                    placeholder="E.g., Requires Zigbee 3.0 Hub for remote app and Matter scenes"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Installation Requirements
                  </label>
                  <input
                    type="text"
                    value={installationRequirements}
                    onChange={(e) => setInstallationRequirements(e.target.value)}
                    placeholder="E.g., Requires neutral wire in modular wall box"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Compatibility Limitations
                  </label>
                  <input
                    type="text"
                    value={compatibilityLimitations}
                    onChange={(e) => setCompatibilityLimitations(e.target.value)}
                    placeholder="E.g., 2.4GHz Wi-Fi only; max 150W LED load"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImg}
                  className="px-5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
