import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import type { BusinessId } from '../../types/product';
import type { BusinessBillingConfig } from '../../types/business';
import { Check, AlertTriangle, Building2, Globe } from 'lucide-react';

const emptyConfig = (id: BusinessId, name: string): BusinessBillingConfig => ({
  id,
  name,
  logoUrl: '',
  phone: '',
  whatsAppNumber: '',
  email: '',
  businessAddress: '',
  billingAddress: '',
  description: '',
  gstin: '',
  gstEnabled: false,
  defaultTaxRate: 18,
  taxLabel: 'GST',
  bankName: '',
  bankAccountHolder: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankBranch: '',
  upiId: '',
  invoicePrefix: id === 'metapro' ? 'MP-INV' : 'KP-INV',
  invoiceTerms: '',
  instagramUrl: '',
  facebookUrl: '',
  youtubeUrl: '',
  linkedinUrl: '',
});

export const AdminSettings: React.FC = () => {
  const { settings, updateSettings, refreshData } = useProducts();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: 'metapro' | 'kumar-pvc' | 'website' =
    tabParam === 'kumar-pvc'
      ? 'kumar-pvc'
      : tabParam === 'website'
      ? 'website'
      : 'metapro';

  const [bizDrafts, setBizDrafts] = useState<Record<BusinessId, BusinessBillingConfig>>({
    metapro: emptyConfig('metapro', 'MetaPro Enterprises'),
    'kumar-pvc': emptyConfig('kumar-pvc', 'Kumar PVC'),
  });
  const [loadingConfigs, setLoadingConfigs] = useState(true);

  const [heroHeadline, setHeroHeadline] = useState(settings.heroHeadline);
  const [heroSubheadline, setHeroSubheadline] = useState(settings.heroSubheadline);
  const [aboutText, setAboutText] = useState(settings.aboutText);

  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingConfigs(true);
    businessApi
      .getBusinesses()
      .then((list) => {
        if (!active) return;
        const mp = list.find((b) => b.id === 'metapro');
        const kp = list.find((b) => b.id === 'kumar-pvc');
        setBizDrafts({
          metapro: mp ? { ...emptyConfig('metapro', 'MetaPro Enterprises'), ...mp } : emptyConfig('metapro', 'MetaPro Enterprises'),
          'kumar-pvc': kp ? { ...emptyConfig('kumar-pvc', 'Kumar PVC'), ...kp } : emptyConfig('kumar-pvc', 'Kumar PVC'),
        });
      })
      .catch((err: any) => {
        if (active) {
          setNotification({
            message: err?.message || 'Could not load business billing settings.',
            type: 'error',
          });
        }
      })
      .finally(() => {
        if (active) setLoadingConfigs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setHeroHeadline(settings.heroHeadline);
    setHeroSubheadline(settings.heroSubheadline);
    setAboutText(settings.aboutText);
  }, [settings]);

  const updateField = <K extends keyof BusinessBillingConfig>(
    bizId: BusinessId,
    field: K,
    value: BusinessBillingConfig[K]
  ) => {
    setBizDrafts((prev) => ({
      ...prev,
      [bizId]: { ...prev[bizId], [field]: value },
    }));
  };

  const handleSaveBusiness = async (e: React.FormEvent, bizId: BusinessId) => {
    e.preventDefault();
    setIsSaving(true);
    setNotification(null);
    try {
      const d = bizDrafts[bizId];
      await businessApi.updateBusiness(bizId, {
        ...d,
        name: d.name.trim(),
        logoUrl: (d.logoUrl || '').trim(),
        phone: (d.phone || '').trim(),
        whatsAppNumber: (d.whatsAppNumber || '').replace(/[^0-9]/g, ''),
        email: (d.email || '').trim(),
        businessAddress: (d.businessAddress || '').trim(),
        billingAddress: (d.billingAddress || '').trim(),
        description: (d.description || '').trim(),
        gstin: (d.gstin || '').trim().toUpperCase(),
        taxLabel: (d.taxLabel || 'GST').trim(),
        bankName: (d.bankName || '').trim(),
        bankAccountHolder: (d.bankAccountHolder || '').trim(),
        bankAccountNumber: (d.bankAccountNumber || '').trim(),
        bankIfsc: (d.bankIfsc || '').trim().toUpperCase(),
        bankBranch: (d.bankBranch || '').trim(),
        upiId: (d.upiId || '').trim(),
        invoicePrefix: (d.invoicePrefix || (bizId === 'metapro' ? 'MP-INV' : 'KP-INV'))
          .trim()
          .toUpperCase(),
        invoiceTerms: (d.invoiceTerms || '').trim(),
        instagramUrl: (d.instagramUrl || '').trim(),
        facebookUrl: (d.facebookUrl || '').trim(),
        youtubeUrl: (d.youtubeUrl || '').trim(),
        linkedinUrl: (d.linkedinUrl || '').trim(),
      });

      if (bizId === 'metapro') {
        await updateSettings({
          businessName: d.name.trim() || 'MetaPro Enterprises',
          businessPhone: (d.phone || '').trim(),
          whatsAppNumber: (d.whatsAppNumber || '').replace(/[^0-9]/g, ''),
          businessEmail: (d.email || '').trim(),
          businessAddress: (d.businessAddress || '').trim(),
          instagramUrl: (d.instagramUrl || '').trim(),
          facebookUrl: (d.facebookUrl || '').trim(),
          youtubeUrl: (d.youtubeUrl || '').trim(),
          linkedinUrl: (d.linkedinUrl || '').trim(),
        });
      }

      await refreshData();

      setNotification({
        message: `${d.name} profile, invoice, and billing settings saved.`,
        type: 'success',
      });
    } catch (err: any) {
      setNotification({
        message: err?.message || 'Failed to save business settings.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setNotification(null);
    try {
      await updateSettings({
        heroHeadline: heroHeadline.trim(),
        heroSubheadline: heroSubheadline.trim(),
        aboutText: aboutText.trim(),
      });
      setNotification({
        message: 'Website text saved successfully.',
        type: 'success',
      });
    } catch (err: any) {
      setNotification({
        message: err?.message || 'Failed to save website settings.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const renderBusinessForm = (bizId: BusinessId) => {
    const draft = bizDrafts[bizId];
    return (
      <form onSubmit={(e) => handleSaveBusiness(e, bizId)} className="space-y-5">
        {/* Public Profile */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h2 className="text-sm font-bold text-gray-900">{draft.name} Public Profile</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Leave any contact field blank to hide it on the customer website and invoices.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Business Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => updateField(bizId, 'name', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Logo URL</label>
              <input
                type="text"
                value={draft.logoUrl || ''}
                onChange={(e) => updateField(bizId, 'logoUrl', e.target.value)}
                placeholder="/assets/... or https://..."
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={draft.phone || ''}
                onChange={(e) => updateField(bizId, 'phone', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                WhatsApp Number (digits with country code)
              </label>
              <input
                type="text"
                value={draft.whatsAppNumber || ''}
                onChange={(e) => updateField(bizId, 'whatsAppNumber', e.target.value)}
                placeholder="e.g. 91XXXXXXXXXX"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
              <input
                type="email"
                value={draft.email || ''}
                onChange={(e) => updateField(bizId, 'email', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Showroom / Business Address
              </label>
              <textarea
                rows={2}
                value={draft.businessAddress || ''}
                onChange={(e) => updateField(bizId, 'businessAddress', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Billing Address (printed on invoices if different)
              </label>
              <textarea
                rows={2}
                value={draft.billingAddress || ''}
                onChange={(e) => updateField(bizId, 'billingAddress', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Private Billing, GST & Invoice Settings */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h3 className="text-sm font-bold text-gray-900">
              Invoice, Tax & Bank Settings (Private — Admin Only)
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Only entered details appear on finalized invoices and PDFs. Bank details are never
              exposed on the public showroom API.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Invoice Number Prefix
              </label>
              <input
                type="text"
                value={draft.invoicePrefix || ''}
                onChange={(e) => updateField(bizId, 'invoicePrefix', e.target.value)}
                placeholder={bizId === 'metapro' ? 'MP-INV' : 'KP-INV'}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono uppercase"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Example: {(draft.invoicePrefix || 'INV').toUpperCase()}-2026-0001
              </p>
            </div>

            <div className="flex flex-col justify-center">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.gstEnabled)}
                  onChange={(e) => updateField(bizId, 'gstEnabled', e.target.checked)}
                  className="rounded border-gray-300"
                />
                <span>Enable Tax / GST on Invoices</span>
              </label>
            </div>

            {draft.gstEnabled && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={draft.gstin || ''}
                    onChange={(e) => updateField(bizId, 'gstin', e.target.value)}
                    placeholder="Verified GSTIN only"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Tax Label
                    </label>
                    <input
                      type="text"
                      value={draft.taxLabel || 'GST'}
                      onChange={(e) => updateField(bizId, 'taxLabel', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Default Rate (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={draft.defaultTaxRate}
                      onChange={(e) =>
                        updateField(bizId, 'defaultTaxRate', Number(e.target.value) || 0)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Bank Name</label>
              <input
                type="text"
                value={draft.bankName || ''}
                onChange={(e) => updateField(bizId, 'bankName', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Account Holder Name
              </label>
              <input
                type="text"
                value={draft.bankAccountHolder || ''}
                onChange={(e) => updateField(bizId, 'bankAccountHolder', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Account Number
              </label>
              <input
                type="text"
                value={draft.bankAccountNumber || ''}
                onChange={(e) => updateField(bizId, 'bankAccountNumber', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">IFSC Code</label>
              <input
                type="text"
                value={draft.bankIfsc || ''}
                onChange={(e) => updateField(bizId, 'bankIfsc', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Bank Branch</label>
              <input
                type="text"
                value={draft.bankBranch || ''}
                onChange={(e) => updateField(bizId, 'bankBranch', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                UPI ID (Optional)
              </label>
              <input
                type="text"
                value={draft.upiId || ''}
                onChange={(e) => updateField(bizId, 'upiId', e.target.value)}
                placeholder="name@bank"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Invoice Terms & Conditions
              </label>
              <textarea
                rows={3}
                value={draft.invoiceTerms || ''}
                onChange={(e) => updateField(bizId, 'invoiceTerms', e.target.value)}
                placeholder="Payment terms, warranty note, etc."
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Social Media */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
            Social Media Links (Optional)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="url"
              value={draft.instagramUrl || ''}
              onChange={(e) => updateField(bizId, 'instagramUrl', e.target.value)}
              placeholder="Instagram URL"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="url"
              value={draft.facebookUrl || ''}
              onChange={(e) => updateField(bizId, 'facebookUrl', e.target.value)}
              placeholder="Facebook URL"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="url"
              value={draft.youtubeUrl || ''}
              onChange={(e) => updateField(bizId, 'youtubeUrl', e.target.value)}
              placeholder="YouTube URL"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="url"
              value={draft.linkedinUrl || ''}
              onChange={(e) => updateField(bizId, 'linkedinUrl', e.target.value)}
              placeholder="LinkedIn URL"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4 text-[#EAB01E]" />
            <span>{isSaving ? 'Saving...' : `Save ${draft.name}`}</span>
          </button>
        </div>
      </form>
    );
  };

  return (
    <AdminLayout
      title="Business Settings"
      subtitle="Configure contact, billing, GST, bank, UPI, and invoice settings separately for each business"
    >
      <div className="max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'metapro' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              activeTab === 'metapro'
                ? 'bg-[#08142C] text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Building2 className="w-4 h-4 text-[#EAB01E]" />
            <span>MetaPro Enterprises</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'kumar-pvc' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              activeTab === 'kumar-pvc'
                ? 'bg-[#08142C] text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Building2 className="w-4 h-4 text-[#EAB01E]" />
            <span>Kumar PVC</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'website' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              activeTab === 'website'
                ? 'bg-[#08142C] text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Globe className="w-4 h-4 text-[#EAB01E]" />
            <span>Homepage & About Text</span>
          </button>
        </div>

        {notification && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
              notification.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {notification.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
        )}

        {loadingConfigs && activeTab !== 'website' ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
            Loading business settings...
          </div>
        ) : (
          <>
            {activeTab === 'metapro' && renderBusinessForm('metapro')}
            {activeTab === 'kumar-pvc' && renderBusinessForm('kumar-pvc')}
          </>
        )}

        {activeTab === 'website' && (
          <form onSubmit={handleSaveWebsite} className="space-y-5">
            <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Homepage Heading
                </label>
                <input
                  type="text"
                  value={heroHeadline}
                  onChange={(e) => setHeroHeadline(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Homepage Description
                </label>
                <textarea
                  rows={2}
                  value={heroSubheadline}
                  onChange={(e) => setHeroSubheadline(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  About Description
                </label>
                <textarea
                  rows={4}
                  value={aboutText}
                  onChange={(e) => setAboutText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-[#EAB01E]" />
                <span>{isSaving ? 'Saving...' : 'Save Website Text'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
};
