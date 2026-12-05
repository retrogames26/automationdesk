import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  createQuotation,
  formatCurrency,
  formatTimestamp,
  generateSafeId,
  updateEnquiryAdmin,
  updateQuotationAdmin,
} from '../../lib/firestoreService';
import { runProductMatchingEngine } from '../../lib/matchingEngine';
import { downloadQuotationPdf } from '../../lib/quotationPdf';
import {
  ENQUIRY_STATUSES,
  Enquiry,
  EnquiryStatus,
  GlobalSettings,
  Product,
  QUOTATION_STATUSES,
  Quotation,
  QuotationAccessoryItem,
  QuotationLineItem,
  QuotationStatus,
} from '../../types/smarthome';

interface AdminEnquiriesProps {
  enquiries: Enquiry[];
  quotations: Quotation[];
  products: Product[];
  settings: GlobalSettings;
  onRefresh: () => Promise<void>;
  initialSelectedEnquiryId?: string | null;
}

export function AdminEnquiries({
  enquiries,
  quotations,
  products,
  settings,
  onRefresh,
  initialSelectedEnquiryId,
}: AdminEnquiriesProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | EnquiryStatus>('All');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedEnquiryId || null
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const selectedEnquiry = useMemo(
    () => enquiries.find((e) => e.id === selectedId) || null,
    [enquiries, selectedId]
  );

  const selectedQuotation = useMemo(
    () =>
      selectedEnquiry
        ? quotations.find((q) => q.enquiryId === selectedEnquiry.id) || null
        : null,
    [quotations, selectedEnquiry]
  );

  // Local editable state for detail panel
  const [adminNotes, setAdminNotes] = useState('');
  const [enquiryStatus, setEnquiryStatus] = useState<EnquiryStatus>('New');
  const [editItems, setEditItems] = useState<QuotationLineItem[]>([]);
  const [editAccessories, setEditAccessories] = useState<QuotationAccessoryItem[]>([]);
  const [editInstallCharge, setEditInstallCharge] = useState(0);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editTaxRate, setEditTaxRate] = useState(settings.defaultTaxRate);
  const [editQuoteStatus, setEditQuoteStatus] = useState<QuotationStatus>('Draft');
  const [editQuoteNotes, setEditQuoteNotes] = useState('');
  const [editValidUntil, setEditValidUntil] = useState('');
  const [addProductId, setAddProductId] = useState('');

  const openEnquiryDetail = (enq: Enquiry) => {
    setSelectedId(enq.id);
    setAdminNotes(enq.adminNotes || '');
    setEnquiryStatus(enq.status);
    setFeedback('');

    const q = quotations.find((quo) => quo.enquiryId === enq.id);
    if (q) {
      setEditItems(q.items);
      setEditAccessories(q.accessories);
      setEditInstallCharge(q.installationCharge);
      setEditDiscount(q.discountAmount);
      setEditTaxRate(q.taxRate);
      setEditQuoteStatus(q.status);
      setEditQuoteNotes(q.notes);
      setEditValidUntil(q.validUntil);
    } else {
      const match = runProductMatchingEngine(
        products,
        {
          totalRooms: enq.totalRooms,
          floors: enq.floors,
          selectedRooms: enq.selectedRooms,
          roomSelections: enq.roomSelections,
          requestedAutomations: enq.requestedAutomations,
          preferredEcosystem: enq.preferredEcosystem,
          connectivityPreference: enq.connectivityPreference,
          installationType: enq.installationType,
          budgetMin: enq.budgetMin,
          budgetMax: enq.budgetMax,
        },
        settings
      );
      setEditItems(
        match.bestMatches.map((m) => ({
          productId: m.product.id,
          name: m.product.name,
          brand: m.product.brand,
          modelNumber: m.product.modelNumber,
          sku: m.product.sku,
          imageUrl: m.product.imageUrl,
          quantity: m.recommendedQuantity,
          unitPrice: m.product.price,
          lineTotal: m.product.price * m.recommendedQuantity,
          categoryType: 'best',
          compatibilityScore: m.compatibilityScore,
        }))
      );
      setEditAccessories(
        match.additionalAccessories.map((a) => ({
          productId: a.product.id,
          name: a.product.name,
          brand: a.product.brand,
          modelNumber: a.product.modelNumber,
          sku: a.product.sku,
          imageUrl: a.product.imageUrl,
          quantity: a.recommendedQuantity,
          unitPrice: a.product.price,
          lineTotal: a.product.price * a.recommendedQuantity,
          reason: a.reason,
        }))
      );
      setEditInstallCharge(match.installationCharge);
      setEditDiscount(0);
      setEditTaxRate(settings.defaultTaxRate);
      setEditQuoteStatus('Draft');
      setEditQuoteNotes('');
      setEditValidUntil(
        new Date(Date.now() + settings.quotationValidityDays * 86400000)
          .toISOString()
          .slice(0, 10)
      );
    }
  };

  const liveMatchForSelected = useMemo(() => {
    if (!selectedEnquiry) return null;
    return runProductMatchingEngine(
      products,
      {
        totalRooms: selectedEnquiry.totalRooms,
        floors: selectedEnquiry.floors,
        selectedRooms: selectedEnquiry.selectedRooms,
        roomSelections: selectedEnquiry.roomSelections,
        requestedAutomations: selectedEnquiry.requestedAutomations,
        preferredEcosystem: selectedEnquiry.preferredEcosystem,
        connectivityPreference: selectedEnquiry.connectivityPreference,
        installationType: selectedEnquiry.installationType,
        budgetMin: selectedEnquiry.budgetMin,
        budgetMax: selectedEnquiry.budgetMax,
      },
      settings
    );
  }, [selectedEnquiry, products, settings]);

  const subtotal = useMemo(() => {
    const itemsSum = editItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    const accSum = editAccessories.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
    return itemsSum + accSum;
  }, [editItems, editAccessories]);

  const taxableAmount = Math.max(0, subtotal + editInstallCharge - editDiscount);
  const taxAmount = Math.round((taxableAmount * editTaxRate) / 100);
  const finalTotal = taxableAmount + taxAmount;

  const handleRerunMatching = async () => {
    if (!selectedEnquiry || !liveMatchForSelected) return;
    setEditItems(
      liveMatchForSelected.bestMatches.map((m) => ({
        productId: m.product.id,
        name: m.product.name,
        brand: m.product.brand,
        modelNumber: m.product.modelNumber,
        sku: m.product.sku,
        imageUrl: m.product.imageUrl,
        quantity: m.recommendedQuantity,
        unitPrice: m.product.price,
        lineTotal: m.product.price * m.recommendedQuantity,
        categoryType: 'best',
        compatibilityScore: m.compatibilityScore,
      }))
    );
    setEditAccessories(
      liveMatchForSelected.additionalAccessories.map((a) => ({
        productId: a.product.id,
        name: a.product.name,
        brand: a.product.brand,
        modelNumber: a.product.modelNumber,
        sku: a.product.sku,
        imageUrl: a.product.imageUrl,
        quantity: a.recommendedQuantity,
        unitPrice: a.product.price,
        lineTotal: a.product.price * a.recommendedQuantity,
        reason: a.reason,
      }))
    );
    setEditInstallCharge(liveMatchForSelected.installationCharge);
    setEnquiryStatus('Products Matched');
    setFeedback('Re-matched against current active catalogue.');
  };

  const handleAddCatalogueProduct = () => {
    if (!addProductId) return;
    const prod = products.find((p) => p.id === addProductId);
    if (!prod) return;

    if (prod.isAccessory) {
      setEditAccessories((prev) => [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          brand: prod.brand,
          modelNumber: prod.modelNumber,
          sku: prod.sku,
          imageUrl: prod.imageUrl,
          quantity: 1,
          unitPrice: prod.price,
          lineTotal: prod.price,
          reason: 'Added by administrator',
        },
      ]);
    } else {
      setEditItems((prev) => [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          brand: prod.brand,
          modelNumber: prod.modelNumber,
          sku: prod.sku,
          imageUrl: prod.imageUrl,
          quantity: 1,
          unitPrice: prod.price,
          lineTotal: prod.price,
          categoryType: 'alternative',
          compatibilityScore: 100,
        },
      ]);
    }
    setAddProductId('');
  };

  const handleSaveChanges = async (override?: {
    enqStatus?: EnquiryStatus;
    quoStatus?: QuotationStatus;
  }) => {
    if (!selectedEnquiry) return;
    setSaving(true);
    setFeedback('');
    try {
      const nextEnqStatus = override?.enqStatus || enquiryStatus;
      const nextQuoStatus = override?.quoStatus || editQuoteStatus;

      const normalizedItems = editItems.map((i) => ({
        ...i,
        lineTotal: i.quantity * i.unitPrice,
      }));
      const normalizedAcc = editAccessories.map((a) => ({
        ...a,
        lineTotal: a.quantity * a.unitPrice,
      }));

      await updateEnquiryAdmin(selectedEnquiry.id, {
        status: nextEnqStatus,
        adminNotes: adminNotes.slice(0, 2000),
        estimatedTotal: finalTotal,
        ...(liveMatchForSelected
          ? {
              matchedBestIds: liveMatchForSelected.bestMatches
                .map((m) => m.product.id)
                .slice(0, 50),
              matchedAccessoryIds: liveMatchForSelected.additionalAccessories
                .map((a) => a.product.id)
                .slice(0, 30),
              matchedAlternativeIds: liveMatchForSelected.alternativeProducts
                .map((a) => a.product.id)
                .slice(0, 50),
              unmatchedRequirements: liveMatchForSelected.unmatchedRequirements
                .map((u) => u.requirement)
                .slice(0, 30),
            }
          : {}),
      });

      if (selectedQuotation) {
        await updateQuotationAdmin(selectedQuotation.id, {
          items: normalizedItems,
          accessories: normalizedAcc,
          subtotal,
          installationCharge: editInstallCharge,
          discountAmount: editDiscount,
          taxRate: editTaxRate,
          taxAmount,
          finalTotal,
          status: nextQuoStatus,
          notes: editQuoteNotes.slice(0, 2000),
          validUntil: editValidUntil,
        });
      } else {
        await createQuotation({
          id: generateSafeId('quo'),
          quotationNumber: `SHD-${Date.now().toString().slice(-6)}`,
          enquiryId: selectedEnquiry.id,
          customerId: selectedEnquiry.customerId,
          customerName: selectedEnquiry.customerName,
          customerEmail: selectedEnquiry.customerEmail,
          customerPhone: selectedEnquiry.customerPhone,
          items: normalizedItems,
          accessories: normalizedAcc,
          subtotal,
          installationCharge: editInstallCharge,
          discountAmount: editDiscount,
          taxRate: editTaxRate,
          taxAmount,
          finalTotal,
          status: nextQuoStatus,
          notes: editQuoteNotes.slice(0, 2000),
          validUntil: editValidUntil,
        });
      }

      setEnquiryStatus(nextEnqStatus);
      setEditQuoteStatus(nextQuoStatus);
      await onRefresh();
      setFeedback('Enquiry and quotation saved.');
    } finally {
      setSaving(false);
    }
  };

  const filteredEnquiries = enquiries.filter(
    (e) => statusFilter === 'All' || e.status === statusFilter
  );

  if (selectedEnquiry) {
    const activeQuotationForPdf: Quotation = {
      id: selectedQuotation?.id || 'preview',
      quotationNumber: selectedQuotation?.quotationNumber || `SHD-${Date.now().toString().slice(-6)}`,
      enquiryId: selectedEnquiry.id,
      customerId: selectedEnquiry.customerId,
      customerName: selectedEnquiry.customerName,
      customerEmail: selectedEnquiry.customerEmail,
      customerPhone: selectedEnquiry.customerPhone,
      items: editItems.map((i) => ({ ...i, lineTotal: i.quantity * i.unitPrice })),
      accessories: editAccessories.map((a) => ({ ...a, lineTotal: a.quantity * a.unitPrice })),
      subtotal,
      installationCharge: editInstallCharge,
      discountAmount: editDiscount,
      taxRate: editTaxRate,
      taxAmount,
      finalTotal,
      status: editQuoteStatus,
      notes: editQuoteNotes,
      validUntil: editValidUntil,
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="p-2 border border-slate-200 bg-white rounded-lg text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Enquiry · {selectedEnquiry.customerName}
              </h1>
              <p className="text-xs text-slate-500">
                {selectedEnquiry.id} · {selectedEnquiry.propertyType} · {selectedEnquiry.totalRooms} rooms
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                void handleSaveChanges({
                  enqStatus: 'Approved',
                  quoStatus: 'Approved',
                })
              }
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve
            </button>
            <button
              type="button"
              onClick={() =>
                void handleSaveChanges({
                  enqStatus: 'Quotation Sent',
                  quoStatus: 'Sent to Customer',
                })
              }
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
            >
              <Send className="w-3.5 h-3.5" />
              Send Quote to Customer
            </button>
            <button
              type="button"
              onClick={() =>
                void handleSaveChanges({
                  enqStatus: 'Rejected',
                  quoStatus: 'Rejected',
                })
              }
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-200 text-red-700 bg-white text-xs font-medium rounded-lg hover:bg-red-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject
            </button>
            <button
              type="button"
              onClick={() => downloadQuotationPdf(activeQuotationForPdf, settings)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            {feedback}
          </div>
        )}

        {/* Customer & Property Metadata Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Customer Details</h2>
            <div className="text-xs space-y-1.5 text-slate-600">
              <div>
                <span className="font-medium text-slate-800">Name:</span>{' '}
                {selectedEnquiry.customerName}
              </div>
              <div>
                <span className="font-medium text-slate-800">Email:</span>{' '}
                {selectedEnquiry.customerEmail}
              </div>
              <div>
                <span className="font-medium text-slate-800">Phone:</span>{' '}
                {selectedEnquiry.customerPhone || 'Not provided'}
              </div>
              <div>
                <span className="font-medium text-slate-800">Submitted:</span>{' '}
                {formatTimestamp(selectedEnquiry.createdAt)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Property & Preferences</h2>
            <div className="text-xs space-y-1.5 text-slate-600">
              <div>
                <span className="font-medium text-slate-800">Type:</span>{' '}
                {selectedEnquiry.propertyType} · {selectedEnquiry.floors} floor(s) ·{' '}
                {selectedEnquiry.totalRooms} rooms
              </div>
              <div>
                <span className="font-medium text-slate-800">Ecosystem:</span>{' '}
                {selectedEnquiry.preferredEcosystem}
              </div>
              <div>
                <span className="font-medium text-slate-800">Connectivity:</span>{' '}
                {selectedEnquiry.connectivityPreference} · {selectedEnquiry.installationType}
              </div>
              <div className="tabular-nums">
                <span className="font-medium text-slate-800">Budget:</span>{' '}
                {formatCurrency(selectedEnquiry.budgetMin, settings.currencySymbol)} –{' '}
                {formatCurrency(selectedEnquiry.budgetMax, settings.currencySymbol)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Workflow Status & Notes</h2>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Enquiry Status</label>
              <select
                value={enquiryStatus}
                onChange={(e) => setEnquiryStatus(e.target.value as EnquiryStatus)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {ENQUIRY_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Internal Admin Notes</label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Site visit observations, wiring notes..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Rooms, Requirements & Missing Products */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Room Selections & Requested Automations
            </h2>
            <div className="text-xs text-slate-600">
              <span className="font-medium text-slate-800">Rooms:</span>{' '}
              {selectedEnquiry.selectedRooms.join(', ')}
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-medium text-slate-800">Automations:</span>{' '}
              {selectedEnquiry.requestedAutomations.join(', ')}
            </div>
            {selectedEnquiry.additionalRequirements && (
              <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span className="font-medium text-slate-800">Customer Notes:</span>{' '}
                {selectedEnquiry.additionalRequirements}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Missing / Unmatched Requirements
              </h2>
              <button
                type="button"
                onClick={handleRerunMatching}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-run Matcher
              </button>
            </div>
            {liveMatchForSelected && liveMatchForSelected.unmatchedRequirements.length === 0 ? (
              <p className="text-xs text-emerald-700">
                All requested automation features matched active catalogue inventory.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-amber-800">
                {liveMatchForSelected?.unmatchedRequirements.map((u) => (
                  <li key={u.requirement}>
                    <span className="font-semibold">{u.requirement}:</span> {u.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Editable Quotation Builder */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Quotation Builder ({selectedQuotation?.quotationNumber || 'New Quotation'})
              </h2>
              <p className="text-xs text-slate-500">
                Adjust quantities, add catalogue products or accessories, and set final pricing before sending.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={addProductId}
                onChange={(e) => setAddProductId(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white max-w-xs"
              >
                <option value="">Add product from catalogue...</option>
                {products
                  .filter((p) => p.status === 'active')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.price, settings.currencySymbol)})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={handleAddCatalogueProduct}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Hardware Item</th>
                  <th className="py-2.5 px-3 font-medium text-right">Match</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-3 font-medium text-right">Unit Price</th>
                  <th className="py-2.5 px-3 font-medium text-right">Line Total</th>
                  <th className="py-2.5 px-3 font-medium text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {editItems.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      <div className="text-slate-500">
                        {item.brand} · {item.sku}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.compatibilityScore}%
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setEditItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, quantity: qty } : x))
                          );
                        }}
                        className="w-16 px-2 py-1 text-right border border-slate-200 rounded tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        value={item.unitPrice}
                        onChange={(e) => {
                          const up = Math.max(0, Number(e.target.value) || 0);
                          setEditItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, unitPrice: up } : x))
                          );
                        }}
                        className="w-24 px-2 py-1 text-right border border-slate-200 rounded tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-medium tabular-nums">
                      {formatCurrency(item.quantity * item.unitPrice, settings.currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setEditItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}

                {editAccessories.map((acc, idx) => (
                  <tr key={`${acc.productId}-${idx}`} className="bg-slate-50/50">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">
                        {acc.name} (Accessory)
                      </div>
                      <div className="text-slate-500">{acc.reason}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">Req.</td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={1}
                        value={acc.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setEditAccessories((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, quantity: qty } : x))
                          );
                        }}
                        className="w-16 px-2 py-1 text-right border border-slate-200 rounded tabular-nums bg-white"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        value={acc.unitPrice}
                        onChange={(e) => {
                          const up = Math.max(0, Number(e.target.value) || 0);
                          setEditAccessories((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, unitPrice: up } : x))
                          );
                        }}
                        className="w-24 px-2 py-1 text-right border border-slate-200 rounded tabular-nums bg-white"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-medium tabular-nums">
                      {formatCurrency(acc.quantity * acc.unitPrice, settings.currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setEditAccessories((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quotation Status
                  </label>
                  <select
                    value={editQuoteStatus}
                    onChange={(e) => setEditQuoteStatus(e.target.value as QuotationStatus)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {QUOTATION_STATUSES.map((qs) => (
                      <option key={qs} value={qs}>
                        {qs}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Valid Until
                  </label>
                  <input
                    type="date"
                    value={editValidUntil}
                    onChange={(e) => setEditValidUntil(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Customer-Facing Quotation Notes
                </label>
                <textarea
                  rows={3}
                  value={editQuoteNotes}
                  onChange={(e) => setEditQuoteNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex justify-between">
                <span className="text-slate-600">Hardware & Accessories Subtotal</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatCurrency(subtotal, settings.currencySymbol)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600">Installation Charge</span>
                <input
                  type="number"
                  min={0}
                  value={editInstallCharge}
                  onChange={(e) => setEditInstallCharge(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-200 rounded tabular-nums"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600">Discount</span>
                <input
                  type="number"
                  min={0}
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-200 rounded tabular-nums"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600">Tax Rate (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={editTaxRate}
                  onChange={(e) => setEditTaxRate(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2 py-1 text-right bg-white border border-slate-200 rounded tabular-nums"
                />
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Calculated Tax</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(taxAmount, settings.currencySymbol)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex justify-between text-sm font-semibold text-slate-900">
                <span>Final Total</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(finalTotal, settings.currencySymbol)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveChanges()}
              disabled={saving}
              className="px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Enquiry & Quotation'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Customer Enquiries</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect property requirements, verify matched products, and approve quotations.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | EnquiryStatus)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Statuses ({enquiries.length})</option>
          {ENQUIRY_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredEnquiries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No enquiries match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Property</th>
                  <th className="py-3 px-4 font-medium">Ecosystem</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Est. Value</th>
                  <th className="py-3 px-4 font-medium text-right">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEnquiries.map((enq) => (
                  <tr key={enq.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{enq.customerName}</div>
                      <div className="text-xs text-slate-500">{enq.customerEmail}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {enq.propertyType} · {enq.totalRooms} rooms
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {enq.preferredEcosystem}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900">
                      {enq.status}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(enq.estimatedTotal, settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                      {formatTimestamp(enq.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEnquiryDetail(enq)}
                        className="text-xs font-medium text-slate-900 hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
