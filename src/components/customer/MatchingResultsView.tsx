import { AlertCircle, CheckCircle2, Download, PackageX, Wrench } from 'lucide-react';
import { formatCurrency } from '../../lib/firestoreService';
import { downloadQuotationPdf } from '../../lib/quotationPdf';
import {
  Enquiry,
  GlobalSettings,
  MatchingResult,
  Quotation,
} from '../../types/smarthome';
import { ProductVisual } from '../common/ProductVisual';

interface MatchingResultsViewProps {
  enquiry: Enquiry;
  quotation: Quotation | null;
  matchResult: MatchingResult;
  settings: GlobalSettings;
  onAcceptQuotation?: (quotationId: string) => Promise<void>;
  onRejectQuotation?: (quotationId: string) => Promise<void>;
}

export function MatchingResultsView({
  enquiry,
  quotation,
  matchResult,
  settings,
  onAcceptQuotation,
  onRejectQuotation,
}: MatchingResultsViewProps) {
  const sym = settings.currencySymbol;
  const noMatchesAtAll =
    matchResult.bestMatches.length === 0 && matchResult.alternativeProducts.length === 0;

  return (
    <div className="space-y-8">
      {/* Summary Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Enquiry {enquiry.id} · {enquiry.propertyType} · {enquiry.preferredEcosystem}
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mt-1">
            Catalogue Product Recommendations & Quotation
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Status: <span className="font-medium text-slate-900">{enquiry.status}</span>
            {' · '}
            {matchResult.bestMatches.length} best match(es) ·{' '}
            {matchResult.additionalAccessories.length} required accessory(s)
          </p>
        </div>

        {quotation && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {quotation.status === 'Sent to Customer' && onAcceptQuotation && onRejectQuotation && (
              <>
                <button
                  type="button"
                  onClick={() => onAcceptQuotation(quotation.id)}
                  className="px-4 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
                >
                  Approve Quotation
                </button>
                <button
                  type="button"
                  onClick={() => onRejectQuotation(quotation.id)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Decline
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => downloadQuotationPdf(quotation, settings)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download PDF Quotation
            </button>
          </div>
        )}
      </div>

      {/* Missing / Unmatched Requirements Banner */}
      {(noMatchesAtAll || matchResult.unmatchedRequirements.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <PackageX className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-amber-950">
                {noMatchesAtAll
                  ? 'No matching product currently available in our catalogue.'
                  : 'Requirements Without Direct Catalogue Match'}
              </h3>
              {matchResult.unmatchedRequirements.map((item) => (
                <div key={item.requirement} className="text-xs text-amber-900">
                  <span className="font-semibold">{item.requirement}:</span> {item.reason}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {matchResult.missingAccessoryWarnings.length > 0 && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            Compatibility & Accessory Advisories
          </div>
          {matchResult.missingAccessoryWarnings.map((warn, i) => (
            <p key={i} className="text-xs text-slate-700">
              {warn}
            </p>
          ))}
        </div>
      )}

      {/* A. Best Match */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">A. Best Match</h3>
            <p className="text-xs text-slate-500">
              Products from our catalogue that directly satisfy your selected rooms, features, and ecosystem.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {matchResult.bestMatches.length} items
          </span>
        </div>

        {matchResult.bestMatches.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No matching product currently available in our catalogue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {matchResult.bestMatches.map(({ product, compatibilityScore, recommendedQuantity, breakdown }) => (
              <div
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <ProductVisual
                  imageUrl={product.imageUrl}
                  name={product.name}
                  category={product.category}
                  className="w-full h-44"
                />
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {product.brand} · {product.modelNumber}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {compatibilityScore}% Compatibility
                      </span>
                    </div>
                    <h4 className="text-base font-semibold text-slate-900 mt-1">
                      {product.name}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                      {product.description}
                    </p>

                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      <div>
                        <span className="font-medium text-slate-800">Matches:</span>{' '}
                        {breakdown.matchedFeatures.join(', ')}
                      </div>
                      <div>
                        <span className="font-medium text-slate-800">Ecosystems:</span>{' '}
                        {product.compatibleEcosystems.join(', ')} · {product.connectivityType}
                      </div>
                      {product.installationRequirements && (
                        <div>
                          <span className="font-medium text-slate-800">Install note:</span>{' '}
                          {product.installationRequirements}
                        </div>
                      )}
                      {breakdown.warnings.map((w, idx) => (
                        <div key={idx} className="text-amber-800">
                          Note: {w}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-xs text-slate-500 tabular-nums">
                      Qty {recommendedQuantity} × {formatCurrency(product.price, sym)}
                    </div>
                    <div className="text-base font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(product.price * recommendedQuantity, sym)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* B. Additional Accessories */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">B. Additional Accessories</h3>
            <p className="text-xs text-slate-500">
              Required hubs, bridges, or switches from our catalogue needed for your matched devices to operate.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {matchResult.additionalAccessories.length} items
          </span>
        </div>

        {matchResult.additionalAccessories.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            All matched products operate standalone without extra hubs or PoE switches.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {matchResult.additionalAccessories.map(({ product, recommendedQuantity, reason, requiredByProductNames }) => (
              <div
                key={product.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-slate-700">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">
                      {product.brand} · {product.modelNumber} · {product.connectivityType}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{product.name}</div>
                    <div className="text-xs text-slate-600 mt-1">{reason}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Required for: {requiredByProductNames.join(', ')}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-xs text-slate-500">
                    Qty {recommendedQuantity} × {formatCurrency(product.price, sym)}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {formatCurrency(product.price * recommendedQuantity, sym)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* C. Alternative Products */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">C. Alternative Products</h3>
            <p className="text-xs text-slate-500">
              Other compatible options from our catalogue in case you prefer another brand or price tier.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {matchResult.alternativeProducts.length} items
          </span>
        </div>

        {matchResult.alternativeProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
            No additional alternative products match these exact criteria in the catalogue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {matchResult.alternativeProducts.map(({ product, compatibilityScore, breakdown }) => (
              <div
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{product.brand}</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {compatibilityScore}% Match
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-1">{product.name}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Supports: {breakdown.matchedFeatures.join(', ')}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{product.connectivityType}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(product.price, sym)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quotation Financial Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Estimated Quotation Summary
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {quotation
                ? `Quotation ${quotation.quotationNumber} · Status: ${quotation.status} · Valid until ${quotation.validUntil}`
                : 'Calculated from active catalogue pricing and configured installation rates.'}
            </p>
          </div>
          {!matchResult.withinBudget && enquiry.budgetMax > 0 && (
            <span className="text-xs font-medium text-amber-800">
              Exceeds target budget ({formatCurrency(enquiry.budgetMax, sym)})
            </span>
          )}
        </div>

        <div className="mt-4 space-y-2.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Recommended Products Subtotal</span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(
                quotation
                  ? quotation.items.reduce((s, i) => s + i.lineTotal, 0)
                  : matchResult.hardwareSubtotal,
                sym
              )}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Required Accessories Subtotal</span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(
                quotation
                  ? quotation.accessories.reduce((s, a) => s + a.lineTotal, 0)
                  : matchResult.accessoriesSubtotal,
                sym
              )}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Installation & Commissioning</span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(
                quotation ? quotation.installationCharge : matchResult.installationCharge,
                sym
              )}
            </span>
          </div>
          {quotation && quotation.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Approved Discount</span>
              <span className="tabular-nums font-medium">
                - {formatCurrency(quotation.discountAmount, sym)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>
              Tax ({quotation ? quotation.taxRate : matchResult.taxRate}%)
            </span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(quotation ? quotation.taxAmount : matchResult.taxAmount, sym)}
            </span>
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-semibold text-slate-900">
            <span>Final Estimated Total</span>
            <span className="tabular-nums">
              {formatCurrency(
                quotation ? quotation.finalTotal : matchResult.estimatedFinalTotal,
                sym
              )}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
