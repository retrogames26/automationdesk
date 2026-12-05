import React, { useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { saveAdminRecord, saveGlobalSettings } from '../../lib/firestoreService';
import { AdminUser, GlobalSettings } from '../../types/smarthome';

interface AdminSettingsProps {
  settings: GlobalSettings;
  admins: AdminUser[];
  onRefresh: () => Promise<void>;
}

export function AdminSettings({ settings, admins, onRefresh }: AdminSettingsProps) {
  const [form, setForm] = useState<GlobalSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  // New Admin record form
  const [newUid, setNewUid] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'super_admin'>('admin');
  const [adminMsg, setAdminMsg] = useState('');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      await saveGlobalSettings({
        companyName: form.companyName,
        companyEmail: form.companyEmail,
        companyPhone: form.companyPhone,
        companyAddress: form.companyAddress,
        currencySymbol: form.currencySymbol,
        currencyCode: form.currencyCode,
        installationFeeType: form.installationFeeType,
        installationFeeValue: Number(form.installationFeeValue) || 0,
        defaultTaxRate: Number(form.defaultTaxRate) || 0,
        quotationValidityDays: Math.max(1, Number(form.quotationValidityDays) || 14),
        quotationTerms: form.quotationTerms,
      });
      await onRefresh();
      setFeedback('Settings saved to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminMsg('');
    try {
      await saveAdminRecord(
        {
          uid: newUid.trim(),
          username: newUsername.trim(),
          email: newEmail.trim(),
          displayName: newDisplayName.trim(),
          role: newRole,
          active: true,
        },
        true
      );
      setNewUid('');
      setNewUsername('');
      setNewEmail('');
      setNewDisplayName('');
      await onRefresh();
      setAdminMsg('Administrator authorization added.');
    } catch (err) {
      setAdminMsg(err instanceof Error ? err.message : 'Unable to add admin.');
    }
  };

  const handleToggleAdminActive = async (adm: AdminUser) => {
    await saveAdminRecord(
      {
        uid: adm.uid,
        username: adm.username,
        email: adm.email,
        displayName: adm.displayName,
        role: adm.role,
        active: !adm.active,
      },
      false
    );
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Business & Quotation Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure company details, installation charges, tax rates, and administrator permissions.
        </p>
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <h2 className="text-sm font-semibold text-slate-900">Quotation & Pricing Defaults</h2>
        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Company Name
            </label>
            <input
              type="text"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Company Email
            </label>
            <input
              type="email"
              required
              value={form.companyEmail}
              onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Company Phone
            </label>
            <input
              type="text"
              value={form.companyPhone}
              onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Office Address
            </label>
            <input
              type="text"
              value={form.companyAddress}
              onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Currency Symbol
            </label>
            <input
              type="text"
              required
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Currency Code
            </label>
            <input
              type="text"
              required
              value={form.currencyCode}
              onChange={(e) => setForm({ ...form, currencyCode: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Installation Fee Model
            </label>
            <select
              value={form.installationFeeType}
              onChange={(e) =>
                setForm({
                  ...form,
                  installationFeeType: e.target.value as 'flat' | 'percentage' | 'per_room',
                })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="percentage">Percentage of Hardware (%)</option>
              <option value="flat">Flat Project Fee</option>
              <option value="per_room">Per Room Rate</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Installation Fee Value
            </label>
            <input
              type="number"
              min={0}
              value={form.installationFeeValue}
              onChange={(e) =>
                setForm({ ...form, installationFeeValue: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Tax Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={form.defaultTaxRate}
              onChange={(e) =>
                setForm({ ...form, defaultTaxRate: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Quotation Validity (Days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={form.quotationValidityDays}
              onChange={(e) =>
                setForm({ ...form, quotationValidityDays: Number(e.target.value) || 14 })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Quotation Terms & Conditions (Printed on PDFs)
          </label>
          <textarea
            rows={4}
            value={form.quotationTerms}
            onChange={(e) => setForm({ ...form, quotationTerms: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Admin Team Management */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Authorized Administrators</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create the user in Firebase Console Authentication first, then register their UID here to grant Admin Portal access.
          </p>
        </div>

        {adminMsg && (
          <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800">
            {adminMsg}
          </div>
        )}

        <form onSubmit={handleAddAdmin} className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={newUid}
            onChange={(e) => setNewUid(e.target.value)}
            placeholder="Firebase Auth UID"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <input
            type="text"
            required
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="Username"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <input
            type="text"
            required
            value={newDisplayName}
            onChange={(e) => setNewDisplayName(e.target.value)}
            placeholder="Display Name"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <div className="flex gap-2">
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as 'admin' | 'super_admin')}
              className="px-2 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-medium">Display Name</th>
                <th className="py-2.5 px-3 font-medium">Username</th>
                <th className="py-2.5 px-3 font-medium">Email</th>
                <th className="py-2.5 px-3 font-medium">Role</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {admins.map((adm) => (
                <tr key={adm.uid}>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{adm.displayName}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{adm.username}</td>
                  <td className="py-2.5 px-3 text-slate-600">{adm.email}</td>
                  <td className="py-2.5 px-3 text-slate-700">{adm.role}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">
                    {adm.active ? 'Active' : 'Inactive'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleAdminActive(adm)}
                      className="text-xs font-medium text-slate-700 hover:underline"
                    >
                      {adm.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
