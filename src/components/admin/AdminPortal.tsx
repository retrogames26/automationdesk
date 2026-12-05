import { useEffect, useState } from 'react';
import {
  Database,
  Download,
  FileText,
  FolderTree,
  GitCompare,
  Inbox,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAllAdmins,
  fetchAllCategoriesAdmin,
  fetchAllCustomersAdmin,
  fetchAllEnquiriesAdmin,
  fetchAllProductsAdmin,
  fetchAllQuotationsAdmin,
  fetchGlobalSettings,
  formatCurrency,
  formatTimestamp,
  seedBusinessCatalogue,
} from '../../lib/firestoreService';
import { DEFAULT_SETTINGS } from '../../lib/matchingEngine';
import { downloadQuotationPdf } from '../../lib/quotationPdf';
import {
  AdminUser,
  Category,
  Enquiry,
  GlobalSettings,
  Product,
  Quotation,
  UserProfile,
} from '../../types/smarthome';
import { AdminCategories } from './AdminCategories';
import { AdminCompatibility } from './AdminCompatibility';
import { AdminEnquiries } from './AdminEnquiries';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminProducts } from './AdminProducts';
import { AdminSettings } from './AdminSettings';

type AdminSection =
  | 'overview'
  | 'enquiries'
  | 'quotations'
  | 'products'
  | 'compatibility'
  | 'categories'
  | 'customers'
  | 'settings';

interface AdminPortalProps {
  onBackToCustomer: () => void;
}

export function AdminPortal({ onBackToCustomer }: AdminPortalProps) {
  const { authReady, isAdmin, adminProfile, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [prods, cats, enqs, quos, custs, adms, cfg] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchAllCategoriesAdmin(),
        fetchAllEnquiriesAdmin(),
        fetchAllQuotationsAdmin(),
        fetchAllCustomersAdmin(),
        fetchAllAdmins(),
        fetchGlobalSettings(),
      ]);
      setProducts(prods);
      setCategories(cats);
      setEnquiries(enqs);
      setQuotations(quos);
      setCustomers(custs);
      setAdmins(adms);
      setSettings(cfg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    }
  }, [authReady, isAdmin]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300 text-sm">
        Initializing SmartHome Desk Administrator Session...
      </div>
    );
  }

  if (!isAdmin) {
    return <AdminLoginPage onBackToCustomer={onBackToCustomer} />;
  }

  const handleSeedCatalogue = async () => {
    setSeeding(true);
    try {
      await seedBusinessCatalogue();
      await loadAdminData();
    } finally {
      setSeeding(false);
    }
  };

  // Dashboard Metrics
  const newEnquiriesCount = enquiries.filter((e) => e.status === 'New').length;
  const pendingQuotationsCount = quotations.filter(
    (q) => q.status === 'Draft' || q.status === 'Pending Approval'
  ).length;
  const approvedQuotationsCount = quotations.filter(
    (q) => q.status === 'Approved' || q.status === 'Customer Accepted'
  ).length;
  const rejectedEnquiriesCount = enquiries.filter((e) => e.status === 'Rejected').length;
  const estimatedEnquiryValue = enquiries.reduce((sum, e) => sum + (e.estimatedTotal || 0), 0);

  const navItems: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox },
    { id: 'quotations', label: 'Quotations', icon: FileText },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'compatibility', label: 'Compatibility', icon: GitCompare },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-950 text-slate-200 flex flex-col shrink-0">
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between lg:block">
          <div className="text-base font-semibold text-white">SmartHome Desk</div>
          <div className="text-xs text-slate-400 mt-0.5">Administrator Portal</div>
        </div>

        <nav className="flex lg:flex-col gap-1 p-3 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSelectedEnquiryId(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white text-slate-950'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-slate-800 hidden lg:block space-y-3">
          <div className="text-xs text-slate-400 truncate">
            Signed in as <span className="text-white font-medium">{adminProfile?.displayName}</span>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onBackToCustomer}
              className="w-full px-3 py-2 text-xs text-left text-slate-300 border border-slate-800 rounded-lg hover:bg-slate-900"
            >
              View Customer Portal
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs text-slate-300 border border-slate-800 rounded-lg hover:bg-slate-900"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Admin Console / <span className="text-slate-900 font-medium capitalize">{section}</span>
          </div>
          <div className="flex items-center gap-3">
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => void handleSeedCatalogue()}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Seeding Catalogue...' : 'Seed Business Catalogue'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="lg:hidden text-xs font-medium text-slate-700"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h1 className="text-xl font-semibold text-slate-900">
                        Operations Overview
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Real-time metrics across your smart home catalogue, customers, and quotation pipeline.
                      </p>
                    </div>
                    {products.length === 0 && (
                      <button
                        type="button"
                        onClick={() => void handleSeedCatalogue()}
                        disabled={seeding}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
                      >
                        <Database className="w-4 h-4" />
                        {seeding
                          ? 'Seeding...'
                          : 'Load Initial Business Catalogue (10 Categories, 21 Products)'}
                      </button>
                    )}
                  </div>

                  {/* 7 Dashboard Metrics */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Total Products</div>
                      <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {products.length}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Total Customers</div>
                      <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {customers.length}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">New Enquiries</div>
                      <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {newEnquiriesCount}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Pending Quotations</div>
                      <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {pendingQuotationsCount}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Approved Quotations</div>
                      <div className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
                        {approvedQuotationsCount}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Rejected Enquiries</div>
                      <div className="text-2xl font-semibold text-red-700 mt-1 tabular-nums">
                        {rejectedEnquiriesCount}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2">
                      <div className="text-xs text-slate-500">Estimated Enquiry Pipeline Value</div>
                      <div className="text-2xl font-semibold text-slate-900 mt-1 font-mono tabular-nums">
                        {formatCurrency(estimatedEnquiryValue, settings.currencySymbol)}
                      </div>
                    </div>
                  </div>

                  {/* Recent Enquiries & Recently Added Products */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">Recent Enquiries</h2>
                        <button
                          type="button"
                          onClick={() => setSection('enquiries')}
                          className="text-xs font-medium text-slate-700 hover:underline"
                        >
                          View all
                        </button>
                      </div>
                      {enquiries.length === 0 ? (
                        <div className="p-6 text-xs text-slate-500">No enquiries submitted yet.</div>
                      ) : (
                        <div className="divide-y divide-slate-200">
                          {enquiries.slice(0, 5).map((enq) => (
                            <div
                              key={enq.id}
                              className="px-5 py-3.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {enq.customerName} · {enq.propertyType}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {enq.status} · {formatTimestamp(enq.createdAt)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEnquiryId(enq.id);
                                  setSection('enquiries');
                                }}
                                className="text-xs font-medium text-slate-900 hover:underline shrink-0"
                              >
                                Review
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Recently Added Products
                        </h2>
                        <button
                          type="button"
                          onClick={() => setSection('products')}
                          className="text-xs font-medium text-slate-700 hover:underline"
                        >
                          Manage catalogue
                        </button>
                      </div>
                      {products.length === 0 ? (
                        <div className="p-6 text-xs text-slate-500">No products in catalogue yet.</div>
                      ) : (
                        <div className="divide-y divide-slate-200">
                          {products.slice(0, 5).map((prod) => (
                            <div
                              key={prod.id}
                              className="px-5 py-3.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {prod.name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {prod.brand} · {prod.category}
                                </div>
                              </div>
                              <div className="text-xs font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                                {formatCurrency(prod.price, settings.currencySymbol)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {section === 'enquiries' && (
                <AdminEnquiries
                  enquiries={enquiries}
                  quotations={quotations}
                  products={products}
                  settings={settings}
                  onRefresh={loadAdminData}
                  initialSelectedEnquiryId={selectedEnquiryId}
                />
              )}

              {section === 'quotations' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-xl font-semibold text-slate-900">All Quotations</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Download quotation PDFs or open the linked enquiry to modify items and approve.
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {quotations.length === 0 ? (
                      <div className="p-10 text-center text-sm text-slate-500">
                        No quotations generated yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                            <tr>
                              <th className="py-3 px-4 font-medium">Quote #</th>
                              <th className="py-3 px-4 font-medium">Customer</th>
                              <th className="py-3 px-4 font-medium">Status</th>
                              <th className="py-3 px-4 font-medium text-right">Final Total</th>
                              <th className="py-3 px-4 font-medium text-right">Valid Until</th>
                              <th className="py-3 px-4 font-medium text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {quotations.map((q) => (
                              <tr key={q.id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-4 font-mono text-xs text-slate-900">
                                  {q.quotationNumber}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="font-medium text-slate-900">{q.customerName}</div>
                                  <div className="text-xs text-slate-500">{q.customerEmail}</div>
                                </td>
                                <td className="py-3 px-4 text-xs font-medium text-slate-800">
                                  {q.status}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                  {formatCurrency(q.finalTotal, settings.currencySymbol)}
                                </td>
                                <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                                  {q.validUntil}
                                </td>
                                <td className="py-3 px-4 text-right space-x-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedEnquiryId(q.enquiryId);
                                      setSection('enquiries');
                                    }}
                                    className="text-xs font-medium text-slate-900 hover:underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => downloadQuotationPdf(q, settings)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    PDF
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
              )}

              {section === 'products' && (
                <AdminProducts
                  products={products}
                  categories={categories}
                  settings={settings}
                  onRefresh={loadAdminData}
                />
              )}

              {section === 'compatibility' && (
                <AdminCompatibility
                  catalogueProducts={products}
                  settings={settings}
                  onRefreshCatalogue={loadAdminData}
                />
              )}

              {section === 'categories' && (
                <AdminCategories categories={categories} onRefresh={loadAdminData} />
              )}

              {section === 'customers' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-xl font-semibold text-slate-900">Registered Customers</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Customer accounts stored in the users collection.
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {customers.length === 0 ? (
                      <div className="p-10 text-center text-sm text-slate-500">
                        No registered customers yet.
                      </div>
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="py-3 px-4 font-medium">Name</th>
                            <th className="py-3 px-4 font-medium">Email</th>
                            <th className="py-3 px-4 font-medium">Phone</th>
                            <th className="py-3 px-4 font-medium text-right">Joined</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {customers.map((c) => (
                            <tr key={c.uid}>
                              <td className="py-3 px-4 font-medium text-slate-900">{c.name}</td>
                              <td className="py-3 px-4 text-xs text-slate-600">{c.email}</td>
                              <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                                {c.phone || '—'}
                              </td>
                              <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                                {formatTimestamp(c.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {section === 'settings' && (
                <AdminSettings
                  settings={settings}
                  admins={admins}
                  onRefresh={loadAdminData}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
