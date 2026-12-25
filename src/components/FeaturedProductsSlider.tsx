import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Layers, ArrowRight, MessageSquare, ClipboardList } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useCart } from '../context/CartContext';
import { productService } from '../services/productService';
import { resolveMaterialImage } from '../assets/materialImages';
import { Product } from '../types/product';

const RESUME_AUTOPLAY_DELAY_MS = 6000;

export const FeaturedProductsSlider: React.FC = () => {
  const { products, sliderConfig, getBusinessById } = useProducts();
  const { addToCart } = useCart();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isCoolingDown, setIsCoolingDown] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', listener);
    return () => mq.removeEventListener?.('change', listener);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const triggerInteractionCooldown = useCallback(() => {
    setIsCoolingDown(true);
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
    }
    cooldownTimerRef.current = window.setTimeout(() => {
      setIsCoolingDown(false);
      cooldownTimerRef.current = null;
    }, RESUME_AUTOPLAY_DELAY_MS);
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

  const shouldAutoplay =
    Boolean(sliderConfig.autoplay) &&
    !prefersReducedMotion &&
    slides.length > 1 &&
    !isHovered &&
    !isFocused &&
    !isCoolingDown;

  useEffect(() => {
    if (!shouldAutoplay) return;

    const delay = Math.min(15000, Math.max(2000, Number(sliderConfig.intervalMs) || 4500));
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, delay);

    return () => window.clearInterval(timer);
  }, [shouldAutoplay, sliderConfig.intervalMs, slides.length]);

  if (!sliderConfig.enabled || slides.length === 0) {
    return null;
  }

  const goToSlide = (idx: number) => {
    triggerInteractionCooldown();
    setCurrentIndex((idx + slides.length) % slides.length);
  };

  const goPrev = () => {
    triggerInteractionCooldown();
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    triggerInteractionCooldown();
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    triggerInteractionCooldown();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }

    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    // Only change slide for deliberate horizontal swipes so vertical scrolling stays smooth
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        setCurrentIndex((prev) => (prev + 1) % slides.length);
      } else {
        setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
      triggerInteractionCooldown();
    }

    touchStartRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (slides.length <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (!nextFocused || !e.currentTarget.contains(nextFocused)) {
      setIsFocused(false);
    }
  };

  const activeProduct = slides[currentIndex] || slides[0];
  const business = getBusinessById(activeProduct.businessId);
  const businessLabel =
    activeProduct.businessName || business?.name || 'MetaPro Enterprises';
  const isAvailable = activeProduct.availability !== 'Out of Stock';

  const getProductSlideImage = (product: Product): string => {
    const isPvcProduct =
      product.name.toLowerCase().includes('pvc') ||
      product.category.toLowerCase().includes('pvc');

    const candidates = [
      ...(Array.isArray(product.images) ? product.images : []),
      product.image,
    ]
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u) => u.length > 0)
      .filter((u) =>
        !isPvcProduct
          ? true
          : !u.includes('material_fluted_wpc_panels') &&
            !u.includes('hero_showroom_interiors')
      );

    if (candidates.length === 0) return '';
    return resolveMaterialImage(candidates[0], product.category);
  };

  const displayImage = getProductSlideImage(activeProduct);

  const waUrl = productService.generateBusinessWhatsAppUrl(
    business.whatsAppNumber,
    `Hello ${businessLabel},\n\nI would like to enquire about ${activeProduct.name} (${activeProduct.category}). Please share availability and quotation.`
  );

  return (
    <section
      aria-label="Featured Products"
      aria-roledescription="carousel"
      className="space-y-4 outline-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={handleBlurCapture}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
            Featured Products
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Selected products from MetaPro Enterprises and Kumar PVC
          </p>
        </div>

        {slides.length > 1 && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className="hidden sm:inline-block text-xs font-medium text-gray-500 tabular-nums mr-1"
              aria-live="polite"
            >
              {currentIndex + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous featured product"
              className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-gray-300 hover:border-[#08142C] text-gray-700 hover:text-[#08142C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next featured product"
              className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-gray-300 hover:border-[#08142C] text-gray-700 hover:text-[#08142C] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="bg-white rounded-2xl border border-[#E5DFD5] overflow-hidden shadow-xs"
      >
        <div
          className="grid grid-cols-1 md:grid-cols-12 items-stretch"
          aria-live="polite"
          aria-atomic="true"
        >
          <Link
            to={`/product/${activeProduct.slug || activeProduct.id}`}
            className="md:col-span-6 lg:col-span-7 relative aspect-[4/3] sm:aspect-[16/10] md:aspect-auto md:h-[380px] lg:h-[430px] xl:h-[460px] bg-[#F7F4EE] overflow-hidden block"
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
                <Layers className="w-9 h-9 mb-2 text-gray-300" />
                <span className="text-sm font-medium text-gray-500 text-center max-w-xs">
                  {activeProduct.name}
                </span>
                <span className="text-xs text-gray-400 mt-1">Image unavailable</span>
              </div>
            )}
          </Link>

          <div className="md:col-span-6 lg:col-span-5 bg-[#FBF9F6] p-5 sm:p-7 lg:p-10 flex flex-col justify-between gap-5 md:min-h-[380px] lg:min-h-[430px] xl:min-h-[460px]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-gray-600 font-medium">
                <span>{businessLabel}</span>
                <span className="text-gray-300" aria-hidden="true">·</span>
                <span>{activeProduct.category}</span>
              </div>

              <Link
                to={`/product/${activeProduct.slug || activeProduct.id}`}
                className="block"
              >
                <h3 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#08142C] leading-snug hover:underline line-clamp-2">
                  {activeProduct.name}
                </h3>
              </Link>

              <p className="text-sm text-gray-600 leading-relaxed line-clamp-3 max-w-lg">
                {activeProduct.description}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                {activeProduct.price > 0 && (
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-[#08142C] tabular-nums">
                      ₹{activeProduct.price.toLocaleString('en-IN')}
                    </span>
                    {activeProduct.unit && (
                      <span className="text-sm text-gray-500">/ {activeProduct.unit}</span>
                    )}
                    <span className="text-xs text-gray-400 ml-0.5">(Indicative)</span>
                  </div>
                )}

                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-gray-700">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isAvailable ? 'bg-emerald-500' : 'bg-gray-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isAvailable ? 'Available' : 'Out of Stock'}</span>
                </span>
              </div>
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
                    <ClipboardList className="w-4 h-4" />
                    <span>Enquire</span>
                  </button>
                )}
              </div>

              {slides.length > 1 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div
                    className="flex items-center flex-wrap"
                    role="tablist"
                    aria-label="Featured product slides"
                  >
                    {slides.map((s, idx) => {
                      const isActive = idx === currentIndex;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={`Show slide ${idx + 1}: ${s.name}`}
                          onClick={() => goToSlide(idx)}
                          className="min-w-[28px] min-h-[32px] flex items-center justify-center cursor-pointer group"
                        >
                          <span
                            className={`h-2 rounded-full transition-all block ${
                              isActive
                                ? 'w-6 bg-[#08142C]'
                                : 'w-2 bg-gray-300 group-hover:bg-gray-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <span className="sm:hidden text-xs font-medium text-gray-500 tabular-nums shrink-0">
                    {currentIndex + 1} / {slides.length}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
