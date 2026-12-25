import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Layers, ArrowRight, MessageSquare } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useCart } from '../context/CartContext';
import { productService } from '../services/productService';
import { resolveMaterialImage } from '../assets/materialImages';
import { Product } from '../types/product';

export const FeaturedMaterialsSlider: React.FC = () => {
  const { products, sliderConfig, getBusinessById } = useProducts();
  const { addToCart } = useCart();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', listener);
    return () => mq.removeEventListener?.('change', listener);
  }, []);

  const slides: Product[] = useMemo(() => {
    if (!sliderConfig?.enabled) return [];
    const activeMap = new Map(
      products.filter((p) => p.active !== false).map((p) => [p.id, p])
    );

    const configuredIds = Array.isArray(sliderConfig.productIds)
      ? sliderConfig.productIds
      : [];

    const ordered: Product[] = [];
    for (const id of configuredIds) {
      const prod = activeMap.get(id);
      if (prod && !ordered.some((o) => o.id === prod.id)) {
        ordered.push(prod);
      }
    }

    if (ordered.length === 0) return [];

    if (sliderConfig.firstSlideProductId) {
      const firstIdx = ordered.findIndex((p) => p.id === sliderConfig.firstSlideProductId);
      if (firstIdx > 0) {
        const [firstItem] = ordered.splice(firstIdx, 1);
        ordered.unshift(firstItem);
      }
    }

    return ordered;
  }, [products, sliderConfig]);

  useEffect(() => {
    if (currentIndex >= slides.length) {
      setCurrentIndex(0);
    }
  }, [slides.length, currentIndex]);

  useEffect(() => {
    if (
      !sliderConfig.autoplay ||
      isPaused ||
      prefersReducedMotion ||
      slides.length <= 1
    ) {
      return;
    }

    const delay = Math.min(15000, Math.max(2000, Number(sliderConfig.intervalMs) || 4500));
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, delay);

    return () => window.clearInterval(timer);
  }, [sliderConfig.autoplay, sliderConfig.intervalMs, isPaused, prefersReducedMotion, slides.length]);

  if (!sliderConfig.enabled || slides.length === 0) {
    return null;
  }

  const goPrev = () => {
    setIsPaused(true);
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setIsPaused(true);
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) {
        setCurrentIndex((prev) => (prev + 1) % slides.length);
      } else {
        setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    }
    touchStartX.current = null;
  };

  const activeProduct = slides[currentIndex] || slides[0];
  const business = getBusinessById(activeProduct.businessId);
  const displayImage = resolveMaterialImage(
    activeProduct.images && activeProduct.images.length > 0
      ? activeProduct.images[0]
      : activeProduct.image,
    activeProduct.category
  );
  const waUrl = productService.generateBusinessWhatsAppUrl(
    business.whatsAppNumber,
    `Hello ${business.name},\n\nI would like to enquire about ${activeProduct.name} (${activeProduct.category}). Please share availability and quotation.`
  );

  return (
    <section
      aria-label="Featured Materials"
      className="space-y-4"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
            Featured Materials
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Selected highlights from our showroom catalogue
          </p>
        </div>

        {slides.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous featured product"
              className="w-10 h-10 rounded-lg bg-white border border-gray-300 hover:border-[#08142C] text-gray-700 hover:text-[#08142C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next featured product"
              className="w-10 h-10 rounded-lg bg-white border border-gray-300 hover:border-[#08142C] text-gray-700 hover:text-[#08142C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <Link
            to={`/product/${activeProduct.slug || activeProduct.id}`}
            className="md:col-span-6 relative aspect-[4/3] md:aspect-auto md:min-h-[340px] bg-gray-100 overflow-hidden block"
          >
            {!imgErrors[activeProduct.id] && displayImage ? (
              <img
                key={activeProduct.id}
                src={displayImage}
                alt={activeProduct.name}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgErrors((prev) => ({ ...prev, [activeProduct.id]: true }))
                }
                className={`w-full h-full object-cover ${
                  prefersReducedMotion ? '' : 'transition-opacity duration-300'
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 p-6">
                <Layers className="w-8 h-8 mb-2" />
                <span className="text-sm text-center">{activeProduct.name}</span>
              </div>
            )}
          </Link>

          <div className="md:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-gray-500 font-medium">
                {activeProduct.businessName} · {activeProduct.category}
              </p>

              <Link to={`/product/${activeProduct.slug || activeProduct.id}`}>
                <h3 className="text-xl sm:text-2xl font-bold text-[#08142C] leading-snug hover:underline">
                  {activeProduct.name}
                </h3>
              </Link>

              {activeProduct.price > 0 && (
                <div className="flex items-baseline gap-1.5 pt-1">
                  <span className="text-2xl font-bold text-[#08142C] tabular-nums">
                    ₹{activeProduct.price.toLocaleString('en-IN')}
                  </span>
                  {activeProduct.unit && (
                    <span className="text-sm text-gray-500">/ {activeProduct.unit}</span>
                  )}
                  <span className="text-xs text-gray-400 ml-1">(Indicative)</span>
                </div>
              )}

              <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
                {activeProduct.description}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  to={`/product/${activeProduct.slug || activeProduct.id}`}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#08142C] hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>View Product</span>
                  <ArrowRight className="w-4 h-4 text-[#EAB01E]" />
                </Link>

                {waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Enquire</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => addToCart(activeProduct, 1)}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-gray-300 hover:border-[#08142C] bg-white text-[#08142C] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Add to Enquiry List</span>
                  </button>
                )}
              </div>

              {slides.length > 1 && (
                <div className="flex items-center gap-2" role="tablist" aria-label="Slide indicators">
                  {slides.map((s, idx) => {
                    const isActive = idx === currentIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show slide ${idx + 1}: ${s.name}`}
                        onClick={() => {
                          setIsPaused(true);
                          setCurrentIndex(idx);
                        }}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          isActive ? 'w-7 bg-[#08142C]' : 'w-2 bg-gray-300 hover:bg-gray-400'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
