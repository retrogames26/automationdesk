import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  FileText,
  LogOut,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchActiveCategories,
  fetchActiveProducts,
  fetchCustomerEnquiries,
  fetchCustomerQuotations,
  fetchGlobalSettings,
  formatCurrency,
  formatTimestamp,
  respondToQuotationCustomer,
} from '../../lib/firestoreService';
import { DEFAULT_SETTINGS, runProductMatchingEngine } from '../../lib/matchingEngine';
import { downloadQuotationPdf } from '../../lib/quotationPdf';
import {
  Category,
  Enquiry,
  GlobalSettings,
  MatchingResult,
  Product,
  Quotation,
} from '../../types/smarthome';
import { ProductVisual } from '../common/ProductVisual';
import { CustomerAuthModal } from './CustomerAuthModal';
import { MatchingResultsView } from './MatchingResultsView';
import { RequirementWizard } from './RequirementWizard';

type CustomerTab = 'overview' | 'configurator' | 'catalogue' | 'enquiries' | 'quotations';

interface CustomerPortalProps {
  onNavigateAdmin: () => void;
}

export function CustomerPortal({ onNavigateAdmin }: CustomerPortalProps) {
  const { authReady, user, userProfile, logout } = useAuth();
  const [tab, setTab] = useState<CustomerTab>('overview');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_SETTINGS);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loadingCatalogue, setLoadingCatalogue] = useState(true);

  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueCategory, setCatalogueCategory] = useState('All');

  const [selectedEnquiryView, setSelectedEnquiryView] = useState<{
    enquiry: Enquiry;
    quotation: Quotation | null;
    matchResult: MatchingResult;
  } | null>(null);

  const loadPublicData = async () => {
    setLoadingCatalogue(true);
    try {
      const [prods, cats, cfg] = await Promise.all([
        fetchActiveProducts(),
        fetchActiveCategories(),
        fetchGlobalSettings(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setSettings(cfg);
    } finally {
      setLoadingCatalogue(false);
    }
  };

  const loadCustomerRecords = async (uid: string) => {
    const [enqs, quos] = await Promise.all([
      fetchCustomerEnquiries(uid),
      fetchCustomerQuotations(uid),
    ]);
    setEnquiries(enqs);
    setQuotations(quos);
  };

  useEffect(() => {
    void loadPublicData();
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void loadCustomerRecords(user.uid);
    } else if (authReady && !user) {
      setEnquiries([]);
      setQuotations([]);
    }
  }, [authReady, user]);

  const handleWizardComplete = (
    enquiry: Enquiry,
    quotation: Quotation,
    matchResult: MatchingResult
  ) => {
    setEnquiries((prev) => [enquiry, ...prev]);
    setQuotations((prev) => [quotation, ...prev]);
    setSelectedEnquiryView({ enquiry, quotation, matchResult });
    setTab('enquiries');
  };

  const handleOpenEnquiry = (enquiry: Enquiry) => {
    const linkedQuotation = quotations.find((q) => q.enquiryId === enquiry.id) || null;
    const matchResult = runProductMatchingEngine(
      products,
      {
        totalRooms: enquiry.totalRooms,
        floors: enquiry.floors,
        selectedRooms: enquiry.selectedRooms,
        roomSelections: enquiry.roomSelections,
        requestedAutomations: enquiry.requestedAutomations,
        preferredEcosystem: enquiry.preferredEcosystem,
        connectivityPreference: enquiry.connectivityPreference,
        installationType: enquiry.installationType,
        budgetMin: enquiry.budgetMin,
        budgetMax: enquiry.budgetMax,
      },
      settings
    );
    setSelectedEnquiryView({ enquiry, quotation: linkedQuotation, matchResult });
    setTab('enquiries');
  };

  const handleCustomerQuotationDecision = async (
    quotationId: string,
    decision: 'Customer Accepted' | 'Rejected'
  ) => {
    await respondToQuotationCustomer(quotationId, decision);
    if (user) {
      await loadCustomerRecords(user.uid);
    }
    if (selectedEnquiryView?.quotation?.id === quotationId) {
      setSelectedEnquiryView({
        ...selectedEnquiryView,
        quotation: { ...selectedEnquiryView.quotation, status: decision },
      });
    }
  };

  const filteredCatalogue = products.filter((p) => {
    const matchesCat = catalogueCategory === 'All' || p.category === catalogueCategory;
    const q = catalogueSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.modelNumber.toLowerCase().includes(q) ||
      p.supportedFeatures.some((f) => f.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const featuredProducts = products.filter((p) => !p.isAccessory).slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setTab('overview');
              setSelectedEnquiryView(null);
            }}
            className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SmartHome Desk
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => {
                setTab('overview');
                setSelectedEnquiryView(null);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'overview' ? 'text-slate-900 underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('configurator');
                setSelectedEnquiryView(null);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'configurator' ? 'text-slate-900 underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Configurator
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('catalogue');
                setSelectedEnquiryView(null);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'catalogue' ? 'text-slate-900 underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('enquiries');
                setSelectedEnquiryView(null);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                tab === 'enquiries' || tab === 'quotations'
                  ? 'text-slate-900 underline underline-offset-4'
                  : 'hover:text-slate-900'
              }`}
            >
              My Enquiries
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900"
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-slate-600 max-w-[140px] truncate">
                  {userProfile?.name || user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Customer Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile quick nav */}
        <div className="md:hidden px-4 pb-2.5 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
          {(['overview', 'configurator', 'catalogue', 'enquiries', 'quotations'] as CustomerTab[]).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setSelectedEnquiryView(null);
                }}
                className={`whitespace-nowrap capitalize shrink-0 py-1 ${
                  tab === t ? 'text-slate-900 font-semibold' : ''
                }`}
              >
                {t === 'enquiries' ? 'My Enquiries' : t}
              </button>
            )
          )}
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="whitespace-nowrap shrink-0 py-1 text-slate-700"
          >
            Admin
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-20 pb-20">
            {/* Hero Split Section */}
            <section className="max-w-7xl mx-auto px-6 pt-12 md:pt-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                  <div className="text-xs font-medium text-slate-500">
                    Home Automation Engineering · Catalogue-Verified Quotations
                  </div>
                  <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] text-balance">
                    Design your smart home from verified inventory.
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    Specify your property layout, room automations, and preferred ecosystem. SmartHome Desk matches your brief directly against our active product catalogue, verifies required hubs, and generates an itemized quotation.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={() => setTab('configurator')}
                      className="inline-flex items-center gap-2 px-5 py-3 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      Start Requirement Wizard
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('catalogue')}
                      className="px-5 py-3 border border-slate-300 bg-white text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      Browse Catalogue
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="h-full min-h-[320px] lg:min-h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
                    <img
                      src="/src/assets/images/hero_smarthome_living_1796476842414.jpg"
                      alt="Architectural smart home living room with recessed linear lighting and wall touch panel"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* 3-Step Workflow Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-14 pt-10 border-t border-slate-200">
                <div>
                  <div className="text-xs font-mono text-slate-500 mb-2">01. Property Scope</div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Room-by-Room Requirements
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5">
                    Select property type, floors, rooms, ecosystem (Alexa, Google, Apple Home, Matter), and wiring constraints.
                  </p>
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-500 mb-2">02. Deterministic Matching</div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Zero Invented Hardware
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5">
                    Matches exclusively against our stocked catalogue with real compatibility percentages and required hub detection.
                  </p>
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-500 mb-2">03. Itemized Quotation</div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Engineer Review & PDF Export
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5">
                    View transparent hardware, accessory, and installation pricing, then export an official PDF quotation.
                  </p>
                </div>
              </div>
            </section>

            {/* Featured Catalogue Section */}
            <section className="max-w-7xl mx-auto px-6">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    Active Automation Catalogue
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Verified devices available for automated matching and quotation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('catalogue')}
                  className="text-sm font-medium text-slate-900 hover:underline whitespace-nowrap"
                >
                  View all ({products.length})
                </button>
              </div>

              {loadingCatalogue ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : featuredProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    No matching product currently available in our catalogue. An administrator can add products or seed the business catalogue from the Admin Portal.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredProducts.map((product) => (
                    <div
                      key={product.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                    >
                      <ProductVisual
                        imageUrl={product.imageUrl}
                        name={product.name}
                        category={product.category}
                        className="w-full h-48"
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="text-xs text-slate-500">
                            {product.brand} · {product.category} · {product.connectivityType}
                          </div>
                          <h3 className="text-base font-semibold text-slate-900 mt-1">
                            {product.name}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                            {product.description}
                          </p>
                        </div>
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-xs text-slate-500">
                            {product.compatibleEcosystems.slice(0, 2).join(' · ')}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(product.price, settings.currencySymbol)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* CONFIGURATOR TAB */}
        {tab === 'configurator' && (
          <section className="max-w-7xl mx-auto px-6 py-10">
            <RequirementWizard
              products={products}
              settings={settings}
              onRequireAuth={() => setAuthModalOpen(true)}
              onComplete={handleWizardComplete}
            />
          </section>
        )}

        {/* CATALOGUE TAB */}
        {tab === 'catalogue' && (
          <section className="max-w-7xl mx-auto px-6 py-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">Product Catalogue</h1>
                <p className="text-sm text-slate-500 mt-1">
                  All products listed below are stocked and eligible for intelligent matching.
                </p>
              </div>
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogueSearch}
                  onChange={(e) => setCatalogueSearch(e.target.value)}
                  placeholder="Search brand, model, or feature..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              {['All', ...categories.map((c) => c.name)].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogueCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    catalogueCategory === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredCatalogue.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                No matching product currently available in our catalogue.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCatalogue.map((product) => (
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
                        <div className="text-xs text-slate-500">
                          {product.brand} · {product.modelNumber} · {product.connectivityType}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1">
                          {product.name}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1.5">{product.description}</p>
                        <div className="mt-3 text-xs text-slate-500">
                          Supports: {product.supportedFeatures.join(', ')}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Ecosystems: {product.compatibleEcosystems.join(', ')}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {product.stockQuantity > 0
                            ? `${product.stockQuantity} in stock`
                            : 'Made to order'}
                        </span>
                        <span className="text-base font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(product.price, settings.currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* MY ENQUIRIES TAB */}
        {tab === 'enquiries' && (
          <section className="max-w-7xl mx-auto px-6 py-10 space-y-6">
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Sign in to view your enquiries and matched products
                </h2>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Customer Sign In
                </button>
              </div>
            ) : selectedEnquiryView ? (
              <div className="space-y-6">
                <button
                  type="button"
                  onClick={() => setSelectedEnquiryView(null)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  ← Back to All Enquiries
                </button>
                <MatchingResultsView
                  enquiry={selectedEnquiryView.enquiry}
                  quotation={selectedEnquiryView.quotation}
                  matchResult={selectedEnquiryView.matchResult}
                  settings={settings}
                  onAcceptQuotation={(qId) =>
                    handleCustomerQuotationDecision(qId, 'Customer Accepted')
                  }
                  onRejectQuotation={(qId) =>
                    handleCustomerQuotationDecision(qId, 'Rejected')
                  }
                />
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold text-slate-900">
                      My Enquiries & Quotations
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                      Track your submitted home automation requirements, matched products, and official quotations.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('quotations')}
                      className="px-3.5 py-2 border border-slate-200 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      View Quotations ({quotations.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('configurator')}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      New Enquiry
                    </button>
                  </div>
                </div>

                {enquiries.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
                    <p className="text-sm text-slate-600">
                      You have not submitted any home automation requirements yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('configurator')}
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
                    >
                      Start Requirement Wizard
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="py-3 px-4 font-medium">Property</th>
                            <th className="py-3 px-4 font-medium">Ecosystem</th>
                            <th className="py-3 px-4 font-medium">Status</th>
                            <th className="py-3 px-4 font-medium text-right">Est. Value</th>
                            <th className="py-3 px-4 font-medium text-right">Submitted</th>
                            <th className="py-3 px-4 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {enquiries.map((enq) => (
                            <tr key={enq.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-slate-900">
                                  {enq.propertyType} ({enq.totalRooms} rooms)
                                </div>
                                <div className="text-xs text-slate-500 truncate max-w-xs">
                                  {enq.requestedAutomations.slice(0, 3).join(', ')}
                                  {enq.requestedAutomations.length > 3
                                    ? ` +${enq.requestedAutomations.length - 3}`
                                    : ''}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-slate-700">
                                {enq.preferredEcosystem}
                              </td>
                              <td className="py-3.5 px-4 font-medium text-slate-900">
                                {enq.status}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                                {formatCurrency(enq.estimatedTotal, settings.currencySymbol)}
                              </td>
                              <td className="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums">
                                {formatTimestamp(enq.createdAt)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEnquiry(enq)}
                                  className="text-xs font-medium text-slate-900 hover:underline"
                                >
                                  View Matches
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* QUOTATIONS TAB */}
        {tab === 'quotations' && (
          <section className="max-w-7xl mx-auto px-6 py-10 space-y-6">
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Sign in to access your quotations
                </h2>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Customer Sign In
                </button>
              </div>
            ) : (
              <>
                <div>
                  <h1 className="text-2xl font-semibold text-slate-900">My Quotations</h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Review itemized quotes, approve sent proposals, and download official PDFs.
                  </p>
                </div>

                {quotations.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                    No quotations generated yet. Submit a requirement in the Configurator to generate one.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {quotations.map((quo) => (
                      <div
                        key={quo.id}
                        className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-slate-500">
                            {quo.quotationNumber} · Valid until {quo.validUntil}
                          </div>
                          <div className="text-base font-semibold text-slate-900 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-slate-500" />
                            <span>
                              {quo.items.length} Product(s) & {quo.accessories.length} Accessory(s)
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-sm font-medium">{quo.status}</span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900 tabular-nums">
                            Total: {formatCurrency(quo.finalTotal, settings.currencySymbol)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          {quo.status === 'Sent to Customer' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCustomerQuotationDecision(quo.id, 'Customer Accepted')
                                }
                                className="px-3.5 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors"
                              >
                                Approve Quote
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCustomerQuotationDecision(quo.id, 'Rejected')
                                }
                                className="px-3.5 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                              >
                                Decline
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadQuotationPdf(quo, settings)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors"
                          >
                            <Download className="w-4 h-4" />
                            Download PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            {settings.companyName} · {settings.companyEmail}
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTab('configurator')}
              className="hover:text-slate-900 transition-colors"
            >
              Configurator
            </button>
            <button
              type="button"
              onClick={() => setTab('catalogue')}
              className="hover:text-slate-900 transition-colors"
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="font-medium text-slate-700 hover:text-slate-900 transition-colors"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>

      <CustomerAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onNavigateAdmin={onNavigateAdmin}
      />
    </div>
  );
}
