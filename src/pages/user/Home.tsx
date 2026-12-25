import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useProducts } from '../../context/ProductContext';
import { ProductCard } from '../../components/ProductCard';
import { FeaturedProductsSlider } from '../../components/FeaturedProductsSlider';
import { resolveMaterialImage } from '../../assets/materialImages';
import { ArrowRight, ChevronRight } from 'lucide-react';

const RECENTLY_VIEWED_KEY = 'metapro_recently_viewed_ids';

export const Home: React.FC = () => {
  const { products, categories, businesses, settings, getBusinessById } = useProducts();
  const [businessFilter, setBusinessFilter] = useState<'all' | 'metapro' | 'kumar-pvc'>('all');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || '[]');
      if (Array.isArray(saved)) {
        setRecentIds(saved.filter((id) => typeof id === 'string'));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activeProducts = useMemo(
    () => products.filter((p) => p.active !== false),
    [products]
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active !== false),
    [categories]
  );

  const metapro = getBusinessById('metapro');

  const hasMultipleBusinesses = useMemo(() => {
    const present = new Set(activeProducts.map((p) => p.businessId));
    return present.size > 1;
  }, [activeProducts]);

  const exploreProducts = useMemo(() => {
    const filtered =
      businessFilter === 'all'
        ? activeProducts
        : activeProducts.filter((p) => p.businessId === businessFilter);
    return filtered.slice(0, 10);
  }, [activeProducts, businessFilter]);

  const recentlyViewedProducts = useMemo(() => {
    if (recentIds.length === 0) return [];
    const byId = new Map(activeProducts.map((p) => [p.id, p]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 5);
  }, [activeProducts, recentIds]);

  return (
    <div className="w-full bg-[#F4F5F7] text-gray-900 min-h-screen font-sans pb-10 sm:pb-14">
      <Helmet
        title="MetaPro Enterprises & Kumar PVC — Materials That Shape Better Spaces"
        description={
          settings.heroSubheadline ||
          'Explore quality interior materials, wall panels, ceiling solutions and hardware for residential and commercial spaces.'
        }
        canonicalPath="/"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'HomeAndConstructionBusiness',
          name: metapro.name || 'MetaPro Enterprises',
          description:
            settings.aboutText ||
            'Explore quality interior materials, wall panels, ceiling solutions and hardware for residential and commercial spaces.',
          ...(metapro.phone ? { telephone: metapro.phone } : {}),
          ...(metapro.email ? { email: metapro.email } : {}),
          ...(metapro.address
            ? {
                address: {
                  '@type': 'PostalAddress',
                  streetAddress: metapro.address,
                  addressCountry: 'IN',
                },
              }
            : {}),
        }}
      />

      <div className="site-container pt-4 sm:pt-6 space-y-6 sm:space-y-9 lg:space-y-10">
        <h1 className="sr-only">MetaPro Enterprises and Kumar PVC Product Catalogue</h1>

        {/* SECTION 1: FEATURED PRODUCTS AUTOMATIC SLIDER */}
        <FeaturedProductsSlider />

        {/* SECTION 2: BROWSE CATEGORIES */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
              Browse Categories
            </h2>
            <Link
              to="/categories"
              className="text-xs sm:text-sm font-semibold text-[#08142C] hover:underline inline-flex items-center gap-0.5 shrink-0"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {activeCategories.slice(0, 10).map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="bg-white rounded-xl border border-gray-200 hover:border-[#08142C]/40 p-3 flex items-center gap-3 transition-colors group min-h-[64px]"
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-gray-100">
                  <img
                    src={resolveMaterialImage(cat.image, cat.name)}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-gray-800 group-hover:text-[#08142C] leading-snug line-clamp-2">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* SECTION 6: EXPLORE PRODUCTS */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
                Explore All Products
              </h2>
            </div>

            {hasMultipleBusinesses && (
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {[
                  { key: 'all', label: 'All Businesses' },
                  ...businesses
                    .filter((b) => b.active !== false)
                    .map((b) => ({ key: b.id, label: b.name })),
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setBusinessFilter(tab.key as any)}
                    className={`px-3.5 min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      businessFilter === tab.key
                        ? 'bg-[#08142C] text-white'
                        : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-5">
            {exploreProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <div className="pt-2 flex justify-center">
            <Link
              to="/products"
              className="min-h-[46px] px-7 py-3 rounded-lg bg-white hover:bg-gray-50 border border-gray-300 text-[#08142C] font-semibold text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>View All Products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Optional subtle Recently Viewed section */}
        {recentlyViewedProducts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">
              Recently Viewed
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-5">
              {recentlyViewedProducts.map((product) => (
                <ProductCard key={`rv-${product.id}`} product={product} />
              ))}
            </div>
          </section>
        )}

        {/* SECTION 7: SIMPLE ENQUIRY EXPLANATION */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
                How to Send an Enquiry
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                No account needed. Browse products and send your enquiry directly to the right business.
              </p>
            </div>
            <Link
              to="/contact"
              className="text-sm font-semibold text-[#08142C] hover:underline shrink-0 self-start sm:self-auto"
            >
              Contact Details →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500 tabular-nums">Step 1</p>
              <h3 className="text-base font-semibold text-gray-900">Find your products</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Search or browse by category to view product photos, details, and availability.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500 tabular-nums">Step 2</p>
              <h3 className="text-base font-semibold text-gray-900">Add to Enquiry List</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Select the items and quantities you need. Products are grouped by business automatically.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-500 tabular-nums">Step 3</p>
              <h3 className="text-base font-semibold text-gray-900">Submit & connect</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Receive a reference number right away and continue on WhatsApp when available.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
