import React, { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { useProducts } from '../../context/ProductContext';
import { resolveMaterialImage } from '../../assets/materialImages';
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Search,
  Star,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';

export const AdminSlider: React.FC = () => {
  const { products, businesses, sliderConfig, updateSliderConfig } = useProducts();

  const [enabled, setEnabled] = useState(sliderConfig.enabled);
  const [autoplay, setAutoplay] = useState(sliderConfig.autoplay);
  const [intervalSec, setIntervalSec] = useState(
    Math.max(2, Math.min(15, Math.round((sliderConfig.intervalMs || 4500) / 1000)))
  );
  const [productIds, setProductIds] = useState<string[]>(sliderConfig.productIds || []);
  const [firstSlideId, setFirstSlideId] = useState<string | null>(
    sliderConfig.firstSlideProductId || null
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [businessFilter, setBusinessFilter] = useState('all');
  const [isSaving, setIsSaving] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewImgErrors, setPreviewImgErrors] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  useEffect(() => {
    setEnabled(sliderConfig.enabled);
    setAutoplay(sliderConfig.autoplay);
    setIntervalSec(
      Math.max(2, Math.min(15, Math.round((sliderConfig.intervalMs || 4500) / 1000)))
    );
    setProductIds(sliderConfig.productIds || []);
    setFirstSlideId(sliderConfig.firstSlideProductId || null);
  }, [sliderConfig]);

  const productMap = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return map;
  }, [products]);

  const selectedProducts = useMemo(
    () =>
      productIds
        .map((id) => productMap.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [productIds, productMap]
  );

  const availableProducts = useMemo(() => {
    const chosen = new Set(productIds);
    return products.filter((p) => {
      if (chosen.has(p.id)) return false;
      const matchesBiz =
        businessFilter === 'all' || (p.businessId || 'metapro') === businessFilter;
      const matchesSearch =
        !searchTerm.trim() ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.businessName || '').toLowerCase().includes(searchTerm.toLowerCase());
      return matchesBiz && matchesSearch;
    });
  }, [products, productIds, businessFilter, searchTerm]);

  const handleAddSlide = (productId: string) => {
    if (!productIds.includes(productId)) {
      const next = [...productIds, productId];
      setProductIds(next);
      if (!firstSlideId) setFirstSlideId(productId);
    }
  };

  const handleRemoveSlide = (productId: string) => {
    const next = productIds.filter((id) => id !== productId);
    setProductIds(next);
    if (firstSlideId === productId) {
      setFirstSlideId(next[0] || null);
    }
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= productIds.length) return;
    const next = [...productIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setProductIds(next);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setMessage(null);
    try {
      await updateSliderConfig({
        enabled,
        autoplay,
        intervalMs: Math.max(2, Math.min(15, intervalSec)) * 1000,
        productIds,
        firstSlideProductId:
          firstSlideId && productIds.includes(firstSlideId)
            ? firstSlideId
            : productIds[0] || null,
      });
      setMessage({
        text: 'Homepage slider settings saved successfully.',
        type: 'success',
      });
    } catch (err: any) {
      setMessage({
        text: err?.message || 'Failed to save slider settings.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewSlides = useMemo(() => {
    const ordered = [...selectedProducts];
    if (ordered.length === 0) return [];
    if (firstSlideId) {
      const idx = ordered.findIndex((p) => p.id === firstSlideId);
      if (idx > 0) {
        const [firstItem] = ordered.splice(idx, 1);
        ordered.unshift(firstItem);
      }
    }
    return ordered;
  }, [selectedProducts, firstSlideId]);

  useEffect(() => {
    if (previewIndex >= previewSlides.length) {
      setPreviewIndex(0);
    }
  }, [previewSlides.length, previewIndex]);

  const previewProduct = previewSlides[previewIndex] || previewSlides[0] || null;
  const previewIsAvailable = previewProduct?.availability !== 'Out of Stock';

  return (
    <AdminLayout
      title="Homepage Slider"
      subtitle="Control which products from MetaPro Enterprises and Kumar PVC appear in the Featured Products slider"
      primaryAction={
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
        >
          <Check className="w-4 h-4 text-[#EAB01E]" />
          <span>{isSaving ? 'Saving...' : 'Save Slider'}</span>
        </button>
      }
    >
      <div className="space-y-6">
        {message && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {message.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Slider Controls */}
        <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <SlidersHorizontal className="w-4 h-4 text-[#08142C]" />
            <h2 className="text-sm font-bold text-gray-900">Slider Display Options</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#08142C]"
              />
              <div>
                <span className="text-sm font-semibold text-gray-900 block">
                  Enable Slider
                </span>
                <span className="text-xs text-gray-500">
                  Show Featured Products on the homepage
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoplay}
                onChange={(e) => setAutoplay(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#08142C]"
              />
              <div>
                <span className="text-sm font-semibold text-gray-900 block">
                  Auto-advance Slides
                </span>
                <span className="text-xs text-gray-500">
                  Pauses on hover or focus
                </span>
              </div>
            </label>

            <div className="p-3.5 rounded-lg border border-gray-200 space-y-1.5">
              <label
                htmlFor="slider-interval"
                className="text-sm font-semibold text-gray-900 block"
              >
                Slide Interval (seconds)
              </label>
              <input
                id="slider-interval"
                type="number"
                min={2}
                max={15}
                value={intervalSec}
                onChange={(e) =>
                  setIntervalSec(Math.max(2, Math.min(15, Number(e.target.value) || 4)))
                }
                className="w-28 px-3 py-1.5 rounded-lg border border-gray-300 text-sm tabular-nums focus:outline-none focus:border-[#08142C]"
              />
            </div>
          </div>
        </section>

        {/* Interactive Multi-Slide Preview */}
        {enabled && previewProduct && (
          <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Featured Products Preview
                </h2>
                <p className="text-xs text-gray-400 mt-0.5 tabular-nums">
                  Slide {previewIndex + 1} of {previewSlides.length}
                  {previewIndex === 0 ? ' (Starts here)' : ''}
                </p>
              </div>
              {previewSlides.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIndex(
                        (prev) => (prev - 1 + previewSlides.length) % previewSlides.length
                      )
                    }
                    aria-label="Preview previous slide"
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-gray-300 hover:border-[#08142C] text-gray-700 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIndex((prev) => (prev + 1) % previewSlides.length)
                    }
                    aria-label="Preview next slide"
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-gray-300 hover:border-[#08142C] text-gray-700 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E5DFD5] bg-[#FBF9F6] overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 aspect-[16/10] sm:aspect-auto sm:h-52 bg-[#F7F4EE]">
                {(() => {
                  const isPvc =
                    previewProduct.name.toLowerCase().includes('pvc') ||
                    previewProduct.category.toLowerCase().includes('pvc');
                  const candidates = [
                    ...(Array.isArray(previewProduct.images) ? previewProduct.images : []),
                    previewProduct.image,
                  ]
                    .map((u) => (typeof u === 'string' ? u.trim() : ''))
                    .filter((u) => u.length > 0)
                    .filter((u) =>
                      !isPvc
                        ? true
                        : !u.includes('material_fluted_wpc_panels') &&
                          !u.includes('hero_showroom_interiors')
                    );
                  const previewImgSrc =
                    candidates.length > 0
                      ? resolveMaterialImage(candidates[0], previewProduct.category)
                      : '';
                  return !previewImgErrors[previewProduct.id] && previewImgSrc ? (
                    <img
                      key={previewProduct.id}
                      src={previewImgSrc}
                      alt={previewProduct.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setPreviewImgErrors((prev) => ({
                          ...prev,
                          [previewProduct.id]: true,
                        }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 p-4">
                      <Layers className="w-7 h-7 mb-1.5" />
                      <span className="text-xs text-center">Image unavailable</span>
                    </div>
                  );
                })()}
              </div>
              <div className="sm:col-span-7 p-5 flex flex-col justify-center space-y-2">
                <span className="text-xs text-gray-600 font-medium">
                  {previewProduct.businessName || 'MetaPro Enterprises'} ·{' '}
                  {previewProduct.category}
                </span>
                <h3 className="text-lg font-bold text-[#08142C] leading-snug">
                  {previewProduct.name}
                </h3>
                {previewProduct.description && (
                  <p className="text-xs text-gray-600 line-clamp-2 max-w-lg">
                    {previewProduct.description}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                  {previewProduct.price > 0 && (
                    <p className="text-base font-bold text-[#08142C] tabular-nums">
                      ₹{previewProduct.price.toLocaleString('en-IN')}
                      {previewProduct.unit ? ` / ${previewProduct.unit}` : ''}
                    </p>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        previewIsAvailable ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    />
                    {previewIsAvailable ? 'Available' : 'Out of Stock'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Selected Slides */}
          <section className="lg:col-span-6 bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-900">
                Selected Slides ({selectedProducts.length})
              </h2>
              <p className="text-xs text-gray-500">
                Removing a slide does not delete the product from the catalogue.
              </p>
            </div>

            {selectedProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No slides selected yet. Add products from the right panel.
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {selectedProducts.map((product, index) => {
                  const isFirst = firstSlideId === product.id;
                  return (
                    <div
                      key={product.id}
                      className="p-4 flex items-center gap-3 hover:bg-gray-50"
                    >
                      <img
                        src={resolveMaterialImage(product.image, product.category)}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900 truncate">
                          {product.name}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {product.businessName || 'MetaPro Enterprises'} · {product.category}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setFirstSlideId(product.id)}
                          title="Set as first slide"
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            isFirst
                              ? 'bg-amber-50 border-amber-300 text-amber-700'
                              : 'border-gray-200 text-gray-400 hover:text-gray-800'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFirst ? 'fill-[#EAB01E]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMove(index, -1)}
                          aria-label="Move up"
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === selectedProducts.length - 1}
                          onClick={() => handleMove(index, 1)}
                          aria-label="Move down"
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlide(product.id)}
                          aria-label="Remove from slider"
                          className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Add Products Panel */}
          <section className="lg:col-span-6 bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50 space-y-3">
              <h2 className="text-sm font-bold text-gray-900">Add Products to Slider</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search products..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-[#08142C]"
                  />
                </div>
                <select
                  value={businessFilter}
                  onChange={(e) => setBusinessFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs focus:outline-none focus:border-[#08142C]"
                >
                  <option value="all">All Businesses</option>
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto divide-y divide-gray-200">
              {availableProducts.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  No matching products available to add.
                </div>
              ) : (
                availableProducts.map((product) => (
                  <div
                    key={product.id}
                    className="p-3.5 flex items-center gap-3 hover:bg-gray-50"
                  >
                    <img
                      src={resolveMaterialImage(product.image, product.category)}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-lg object-cover border border-gray-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {product.name}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {product.businessName || 'MetaPro Enterprises'} · {product.category}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddSlide(product.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#EAB01E]" />
                      <span>Add</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            <Check className="w-4 h-4 text-[#EAB01E]" />
            <span>{isSaving ? 'Saving...' : 'Save Slider Settings'}</span>
          </button>
        </div>
      </div>
    </AdminLayout>
  );
};
