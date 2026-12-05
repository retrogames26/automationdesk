import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  GitCompare,
  Plus,
  Upload,
  XCircle,
} from 'lucide-react';
import { checkSetupCompatibility } from '../../lib/compatibilityChecker';
import { bulkImportProducts, formatCurrency } from '../../lib/firestoreService';
import { runProductMatchingEngine } from '../../lib/matchingEngine';
import { downloadSampleXlsxTemplate, parseProductsXlsx } from '../../lib/xlsxUtils';
import {
  AUTOMATION_REQUIREMENTS,
  CONNECTIVITY_PREFERENCES,
  ConnectivityPreference,
  GlobalSettings,
  INSTALLATION_TYPES,
  InstallationType,
  Product,
  SMART_ECOSYSTEMS,
  SmartEcosystem,
} from '../../types/smarthome';

interface AdminCompatibilityProps {
  catalogueProducts: Product[];
  settings: GlobalSettings;
  onRefreshCatalogue: () => Promise<void>;
}

export function AdminCompatibility({
  catalogueProducts,
  settings,
  onRefreshCatalogue,
}: AdminCompatibilityProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sourceMode, setSourceMode] = useState<'xlsx' | 'catalogue'>('xlsx');
  const [xlsxProducts, setXlsxProducts] = useState<Product[]>([]);
  const [xlsxSheetName, setXlsxSheetName] = useState('');
  const [xlsxErrors, setXlsxErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState('');

  // Active check mode
  const [checkMode, setCheckMode] = useState<'setup' | 'scenario'>('setup');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetEcosystem, setTargetEcosystem] = useState<SmartEcosystem>('No preference');

  // Scenario testing state
  const [scenarioAutomations, setScenarioAutomations] = useState<string[]>([
    'Smart lighting',
    'Smart switches',
    'Smart locks',
  ]);
  const [scenarioConnectivity, setScenarioConnectivity] =
    useState<ConnectivityPreference>('Wireless');
  const [scenarioInstallType, setScenarioInstallType] =
    useState<InstallationType>('New installation');
  const [scenarioBudgetMax, setScenarioBudgetMax] = useState(250000);

  const activePool = useMemo(() => {
    if (sourceMode === 'xlsx' && xlsxProducts.length > 0) {
      // Combine uploaded sheet with active catalogue accessories so dependencies can resolve against both
      const map = new Map<string, Product>();
      for (const p of catalogueProducts) map.set(p.id, p);
      for (const p of xlsxProducts) map.set(p.id, p);
      return {
        selectable: xlsxProducts,
        fullPool: Array.from(map.values()),
      };
    }
    return {
      selectable: catalogueProducts,
      fullPool: catalogueProducts,
    };
  }, [sourceMode, xlsxProducts, catalogueProducts]);

  const handleXlsxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setXlsxErrors([]);
    setImportFeedback('');
    try {
      const buffer = await file.arrayBuffer();
      const result = await parseProductsXlsx(buffer);
      const loaded = result.products as Product[];
      setXlsxProducts(loaded);
      setXlsxSheetName(result.sheetName);
      setXlsxErrors(result.errors);
      setSourceMode('xlsx');
      // Auto-select up to 8 non-accessory products for immediate compatibility report
      const autoSelect = loaded
        .filter((p) => !p.isAccessory)
        .slice(0, 8)
        .map((p) => p.id);
      setSelectedIds(autoSelect.length >= 2 ? autoSelect : loaded.slice(0, 8).map((p) => p.id));
    } catch (err) {
      setXlsxErrors([
        err instanceof Error ? err.message : 'Unable to read the uploaded XLSX file.',
      ]);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImportXlsxToFirestore = async () => {
    if (xlsxProducts.length === 0) return;
    setImporting(true);
    setImportFeedback('');
    try {
      const count = await bulkImportProducts(xlsxProducts);
      await onRefreshCatalogue();
      setImportFeedback(`Imported ${count} product(s) from "${xlsxSheetName}" into Firestore.`);
    } catch (err) {
      setImportFeedback(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const toggleProductSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedProducts = useMemo(
    () => activePool.selectable.filter((p) => selectedIds.includes(p.id)),
    [activePool.selectable, selectedIds]
  );

  const compatibilityReport = useMemo(
    () => checkSetupCompatibility(selectedProducts, activePool.fullPool, targetEcosystem),
    [selectedProducts, activePool.fullPool, targetEcosystem]
  );

  const scenarioMatchResult = useMemo(
    () =>
      runProductMatchingEngine(
        activePool.selectable,
        {
          totalRooms: 4,
          floors: 1,
          selectedRooms: ['Living room', 'Bedroom', 'Entire home'],
          roomSelections: [{ room: 'Entire home', automations: scenarioAutomations }],
          requestedAutomations: scenarioAutomations,
          preferredEcosystem: targetEcosystem,
          connectivityPreference: scenarioConnectivity,
          installationType: scenarioInstallType,
          budgetMin: 0,
          budgetMax: scenarioBudgetMax,
        },
        settings
      ),
    [
      activePool.selectable,
      scenarioAutomations,
      targetEcosystem,
      scenarioConnectivity,
      scenarioInstallType,
      scenarioBudgetMax,
      settings,
    ]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Product Compatibility Checker (.xlsx)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload your product list as an Excel (.xlsx) workbook to validate ecosystem alignment, hub dependencies, and installation compatibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void downloadSampleXlsxTemplate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Sample .xlsx Template
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleXlsxUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Product List (.xlsx)
          </button>
        </div>
      </div>

      {/* Data Source & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setSourceMode('xlsx');
                if (xlsxProducts.length > 0) {
                  setSelectedIds(xlsxProducts.slice(0, 6).map((p) => p.id));
                }
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sourceMode === 'xlsx'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Uploaded XLSX ({xlsxProducts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode('catalogue');
                setSelectedIds(
                  catalogueProducts
                    .filter((p) => !p.isAccessory)
                    .slice(0, 6)
                    .map((p) => p.id)
                );
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sourceMode === 'catalogue'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Firestore Catalogue ({catalogueProducts.length})
            </button>
          </div>

          {sourceMode === 'xlsx' && xlsxProducts.length > 0 && (
            <button
              type="button"
              onClick={() => void handleImportXlsxToFirestore()}
              disabled={importing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-300 bg-white text-slate-900 text-xs font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {importing ? 'Importing...' : 'Save XLSX List to Firestore Catalogue'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setCheckMode('setup')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              checkMode === 'setup'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cross-Product Compatibility
          </button>
          <button
            type="button"
            onClick={() => setCheckMode('scenario')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              checkMode === 'scenario'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Simulate Customer Match
          </button>
        </div>
      </div>

      {importFeedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {importFeedback}
        </div>
      )}

      {xlsxErrors.length > 0 && (
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-semibold">Spreadsheet Notices:</div>
          {xlsxErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {activePool.selectable.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Upload your .xlsx product list to check compatibility
            </h2>
            <p className="text-xs text-slate-500">
              Include columns such as Name, Brand, Category, Compatible Ecosystems, Supported Features, Connectivity, Required Accessories, and Limitations—or download our sample template.
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
            >
              Choose .xlsx File
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('catalogue')}
              className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50"
            >
              Use Active Firestore Catalogue
            </button>
          </div>
        </div>
      ) : checkMode === 'setup' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Product Picker */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Select Products to Compare ({selectedIds.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {sourceMode === 'xlsx' ? `Sheet: ${xlsxSheetName}` : 'Active Firestore Catalogue'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(activePool.selectable.map((p) => p.id))
                  }
                  className="text-xs font-medium text-slate-700 hover:underline"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs font-medium text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="p-3 border-b border-slate-100 bg-slate-50">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Ecosystem Filter
              </label>
              <select
                value={targetEcosystem}
                onChange={(e) => setTargetEcosystem(e.target.value as SmartEcosystem)}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {SMART_ECOSYSTEMS.map((eco) => (
                  <option key={eco} value={eco}>
                    {eco}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {activePool.selectable.map((prod) => {
                const checked = selectedIds.includes(prod.id);
                return (
                  <label
                    key={prod.id}
                    className={`flex items-start gap-3 p-3.5 cursor-pointer hover:bg-slate-50 transition-colors ${
                      checked ? 'bg-slate-50/80' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProductSelection(prod.id)}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {prod.name}
                      </div>
                      <div className="text-xs text-slate-800 mt-0.5">
                        <span className="font-mono font-medium text-slate-900">{prod.id}</span> ·{' '}
                        {prod.brand} · {prod.connectivityType} ·{' '}
                        {prod.compatibleEcosystems.join(', ')}
                      </div>
                      {prod.requiredAccessoryIds.length > 0 && (
                        <div className="text-xs text-amber-800 mt-0.5">
                          Requires: {prod.requiredAccessoryIds.join(', ')}
                        </div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Compatibility Analysis Report */}
          <div className="lg:col-span-7 space-y-6">
            {/* Verdict Summary */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {compatibilityReport.overallStatus === 'Fully Compatible' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                  ) : compatibilityReport.overallStatus === 'Ecosystem Conflict Detected' ? (
                    <XCircle className="w-6 h-6 text-red-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs text-slate-500">Compatibility Verdict</div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {compatibilityReport.overallStatus}
                    </h2>
                  </div>
                </div>
                {selectedProducts.length >= 2 && (
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Compatibility Score</div>
                    <div className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
                      {compatibilityReport.compatibilityScore}%
                    </div>
                  </div>
                )}
              </div>

              {selectedProducts.length >= 2 && (
                <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
                  <div>
                    <span className="font-medium text-slate-800">
                      Shared Ecosystems Across All Selected Items:
                    </span>{' '}
                    {compatibilityReport.sharedEcosystems.length > 0
                      ? compatibilityReport.sharedEcosystems.join(' · ')
                      : 'None — selected products do not share a single common ecosystem.'}
                  </div>
                </div>
              )}
            </div>

            {/* Ecosystem Conflicts */}
            {compatibilityReport.ecosystemConflicts.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-2">
                <h3 className="text-xs font-semibold text-red-950">
                  Ecosystem Compatibility Conflicts
                </h3>
                {compatibilityReport.ecosystemConflicts.map((c, idx) => (
                  <div key={idx} className="text-xs text-red-900">
                    <span className="font-semibold">{c.productName}:</span> {c.reason}
                  </div>
                ))}
              </div>
            )}

            {/* Required Hubs & Accessories */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Required Hubs, Bridges & Accessory Dependencies
              </h3>
              {compatibilityReport.dependencies.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No additional hub or accessory dependencies declared for the selected products.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {compatibilityReport.dependencies.map((dep, idx) => (
                    <div
                      key={idx}
                      className="py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {dep.requiredByProductName} → {dep.matchedAccessory?.name || dep.reference}
                        </div>
                        <div className="text-slate-600 mt-0.5">{dep.note}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-medium ${
                            dep.status === 'included'
                              ? 'text-emerald-700'
                              : dep.status === 'available_in_pool'
                              ? 'text-amber-800'
                              : 'text-red-700'
                          }`}
                        >
                          {dep.status === 'included'
                            ? 'Included'
                            : dep.status === 'available_in_pool'
                            ? 'Required'
                            : 'Missing'}
                        </span>
                        {dep.status === 'available_in_pool' && dep.matchedAccessory && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedIds((prev) =>
                                dep.matchedAccessory && !prev.includes(dep.matchedAccessory.id)
                                  ? [...prev, dep.matchedAccessory.id]
                                  : prev
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 bg-slate-900 text-white rounded text-[11px]"
                          >
                            <Plus className="w-3 h-3" />
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pairwise Compatibility Matrix */}
            {compatibilityReport.pairwiseMatrix.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-slate-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Pairwise Compatibility Breakdown
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {compatibilityReport.pairwiseMatrix.map((pair, idx) => (
                    <div key={idx} className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-slate-900">
                          {pair.productAName} + {pair.productBName}
                        </div>
                        <div className="text-slate-600 mt-0.5">{pair.detail}</div>
                      </div>
                      <span
                        className={`font-medium shrink-0 ${
                          pair.status === 'compatible'
                            ? 'text-emerald-700'
                            : pair.status === 'compatible_with_hub'
                            ? 'text-amber-800'
                            : 'text-red-700'
                        }`}
                      >
                        {pair.status === 'compatible'
                          ? 'Compatible'
                          : pair.status === 'compatible_with_hub'
                          ? 'Needs Hub'
                          : 'Conflict'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Installation & Limitation Advisories */}
            {compatibilityReport.installationAdvisories.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Installation & Limitation Advisories
                </h3>
                {compatibilityReport.installationAdvisories.map((adv, i) => (
                  <div key={i} className="text-xs text-slate-600 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                    <div className="font-semibold text-slate-800">{adv.productName}</div>
                    {adv.requirement && <div>Install: {adv.requirement}</div>}
                    {adv.limitation && <div className="text-amber-800">Limit: {adv.limitation}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Scenario Matching Mode against Uploaded XLSX or Catalogue */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Test Customer Requirements
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ecosystem
              </label>
              <select
                value={targetEcosystem}
                onChange={(e) => setTargetEcosystem(e.target.value as SmartEcosystem)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {SMART_ECOSYSTEMS.map((eco) => (
                  <option key={eco} value={eco}>
                    {eco}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Connectivity
              </label>
              <select
                value={scenarioConnectivity}
                onChange={(e) =>
                  setScenarioConnectivity(e.target.value as ConnectivityPreference)
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {CONNECTIVITY_PREFERENCES.map((cp) => (
                  <option key={cp} value={cp}>
                    {cp}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Installation Type
              </label>
              <select
                value={scenarioInstallType}
                onChange={(e) =>
                  setScenarioInstallType(e.target.value as InstallationType)
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {INSTALLATION_TYPES.map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Budget ({settings.currencyCode})
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={scenarioBudgetMax}
                onChange={(e) => setScenarioBudgetMax(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Automation Requirements
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto">
                {AUTOMATION_REQUIREMENTS.map((req) => {
                  const active = scenarioAutomations.includes(req);
                  return (
                    <button
                      key={req}
                      type="button"
                      onClick={() =>
                        setScenarioAutomations((prev) =>
                          prev.includes(req)
                            ? prev.filter((x) => x !== req)
                            : [...prev, req]
                        )
                      }
                      className={`px-2 py-1 text-xs rounded border ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {req}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">Simulated Match Total</div>
                <div className="text-xl font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(
                    scenarioMatchResult.estimatedFinalTotal,
                    settings.currencySymbol
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-600 text-right">
                <div>{scenarioMatchResult.bestMatches.length} Best Match(es)</div>
                <div>{scenarioMatchResult.additionalAccessories.length} Required Accessory(s)</div>
              </div>
            </div>

            {scenarioMatchResult.unmatchedRequirements.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 space-y-1">
                <div className="font-semibold">Unmatched Requirements:</div>
                {scenarioMatchResult.unmatchedRequirements.map((u) => (
                  <div key={u.requirement}>
                    {u.requirement}: {u.reason}
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {scenarioMatchResult.bestMatches.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No matching product currently available in our catalogue.
                </div>
              ) : (
                scenarioMatchResult.bestMatches.map((m) => (
                  <div key={m.product.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{m.product.name}</div>
                      <div className="text-xs text-slate-500">
                        {m.product.brand} · {m.product.connectivityType} · Matches:{' '}
                        {m.breakdown.matchedFeatures.join(', ')}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-mono font-semibold text-slate-900">
                        {m.compatibilityScore}% Match
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatCurrency(m.product.price, settings.currencySymbol)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
