import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { AdminLayout } from '../../components/AdminLayout';
import { BusinessId, BusinessProfile } from '../../types/product';
import { Check, AlertTriangle, Building2, Globe } from 'lucide-react';

export const AdminSettings: React.FC = () => {
  const { settings, businesses, updateBusiness, updateSettings } = useProducts();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: 'metapro' | 'kumar-pvc' | 'website' =
    tabParam === 'kumar-pvc'
      ? 'kumar-pvc'
      : tabParam === 'website'
      ? 'website'
      : 'metapro';

  const [bizDrafts, setBizDrafts] = useState<Record<BusinessId, BusinessProfile>>({
    metapro: businesses.find((b) => b.id === 'metapro') || {
      id: 'metapro',
      name: 'MetaPro Enterprises',
      logoUrl: '',
      phone: '',
      whatsAppNumber: '',
      email: '',
      address: '',
      description: '',
      instagramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
      active: true,
    },
    'kumar-pvc': businesses.find((b) => b.id === 'kumar-pvc') || {
      id: 'kumar-pvc',
      name: 'Kumar PVC',
      logoUrl: '',
      phone: '',
      whatsAppNumber: '',
      email: '',
      address: '',
      description: '',
      instagramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
      active: true,
    },
  });

  const [heroHeadline, setHeroHeadline] = useState(settings.heroHeadline);
  const [heroSubheadline, setHeroSubheadline] = useState(settings.heroSubheadline);
  const [aboutText, setAboutText] = useState(settings.aboutText);

  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    setBizDrafts((prev) => ({
      metapro: businesses.find((b) => b.id === 'metapro') || prev.metapro,
      'kumar-pvc': businesses.find((b) => b.id === 'kumar-pvc') || prev['kumar-pvc'],
    }));
  }, [businesses]);

  useEffect(() => {
    setHeroHeadline(settings.heroHeadline);
    setHeroSubheadline(settings.heroSubheadline);
    setAboutText(settings.aboutText);
  }, [settings]);

  const updateField = (
    bizId: BusinessId,
    field: keyof BusinessProfile,
    value: string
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
      const draft = bizDrafts[bizId];
      await updateBusiness(bizId, {
        name: draft.name.trim(),
        logoUrl: (draft.logoUrl || '').trim(),
        phone: (draft.phone || '').trim(),
        whatsAppNumber: (draft.whatsAppNumber || '').replace(/[^0-9]/g, ''),
        email: (draft.email || '').trim(),
        address: (draft.address || '').trim(),
        description: (draft.description || '').trim(),
        instagramUrl: (draft.instagramUrl || '').trim(),
        facebookUrl: (draft.facebookUrl || '').trim(),
        youtubeUrl: (draft.youtubeUrl || '').trim(),
        linkedinUrl: (draft.linkedinUrl || '').trim(),
      });

      // Keep legacy settings synced with MetaPro primary contact details
      if (bizId === 'metapro') {
        await updateSettings({
          businessName: draft.name.trim() || 'MetaPro Enterprises',
          businessPhone: (draft.phone || '').trim(),
          whatsAppNumber: (draft.whatsAppNumber || '').replace(/[^0-9]/g, ''),
          businessEmail: (draft.email || '').trim(),
          businessAddress: (draft.address || '').trim(),
          instagramUrl: (draft.instagramUrl || '').trim(),
          facebookUrl: (draft.facebookUrl || '').trim(),
          youtubeUrl: (draft.youtubeUrl || '').trim(),
          linkedinUrl: (draft.linkedinUrl || '').trim(),
        });
      }

      setNotification({
        message: `${draft.name} details saved successfully.`,
        type: 'success',
      });
    } catch (err: any) {
      setNotification({
        message: err?.message || 'Failed to save business details.',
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
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h2 className="text-sm font-bold text-gray-900">{draft.name} Profile</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Leave any contact field blank to hide it on the customer website.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Business Name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => updateField(bizId, 'name', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Logo URL (Optional)
              </label>
              <input
                type="text"
                value={draft.logoUrl || ''}
                onChange={(e) => updateField(bizId, 'logoUrl', e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={draft.phone || ''}
                onChange={(e) => updateField(bizId, 'phone', e.target.value)}
                placeholder="Leave blank if not configured"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#08142C]"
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
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={draft.email || ''}
                onChange={(e) => updateField(bizId, 'email', e.target.value)}
                placeholder="business@example.com"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Address
              </label>
              <textarea
                rows={2}
                value={draft.address || ''}
                onChange={(e) => updateField(bizId, 'address', e.target.value)}
                placeholder="Shop / showroom address"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Short Description
              </label>
              <textarea
                rows={2}
                value={draft.description || ''}
                onChange={(e) => updateField(bizId, 'description', e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
            Social Media Links (Optional)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Instagram URL
              </label>
              <input
                type="url"
                value={draft.instagramUrl || ''}
                onChange={(e) => updateField(bizId, 'instagramUrl', e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Facebook URL
              </label>
              <input
                type="url"
                value={draft.facebookUrl || ''}
                onChange={(e) => updateField(bizId, 'facebookUrl', e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                YouTube URL
              </label>
              <input
                type="url"
                value={draft.youtubeUrl || ''}
                onChange={(e) => updateField(bizId, 'youtubeUrl', e.target.value)}
                placeholder="https://youtube.com/..."
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                LinkedIn URL
              </label>
              <input
                type="url"
                value={draft.linkedinUrl || ''}
                onChange={(e) => updateField(bizId, 'linkedinUrl', e.target.value)}
                placeholder="https://linkedin.com/..."
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>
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
      title="Website Settings"
      subtitle="Update contact details for MetaPro Enterprises and Kumar PVC separately, and edit homepage text"
    >
      <div className="max-w-4xl space-y-5">
        {/* Tabs */}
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

        {activeTab === 'metapro' && renderBusinessForm('metapro')}
        {activeTab === 'kumar-pvc' && renderBusinessForm('kumar-pvc')}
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
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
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
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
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
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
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
