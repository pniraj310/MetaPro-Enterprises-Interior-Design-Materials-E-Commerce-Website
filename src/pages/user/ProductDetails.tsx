import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useProducts } from '../../context/ProductContext';
import { useCart } from '../../context/CartContext';
import {
  buildTelHref,
  formatPhoneDisplay,
  productService,
} from '../../services/productService';
import { ProductCard } from '../../components/ProductCard';
import { resolveMaterialImage } from '../../assets/materialImages';
import { Product } from '../../types/product';
import {
  ArrowLeft,
  MessageSquare,
  Phone,
  Plus,
  Minus,
  Check,
  ClipboardList,
  Share2,
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  X,
  Building2,
} from 'lucide-react';

const RECENTLY_VIEWED_KEY = 'metapro_recently_viewed_ids';

export const ProductDetails: React.FC = () => {
  const { id, slug } = useParams<{ id?: string; slug?: string }>();
  const { getProduct, getBusinessById, products, isLoading } = useProducts();
  const { cart, addToCart, setIsCartDrawerOpen } = useCart();

  const lookupKey = slug || id;
  const product = lookupKey ? getProduct(lookupKey) : undefined;

  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveImageIndex(0);
    setSelectedQuantity(1);
    setShowShareMenu(false);
  }, [slug, id]);

  // Record recently viewed product ID in localStorage
  useEffect(() => {
    if (!product?.id) return;
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      const parsed: string[] = raw ? JSON.parse(raw) : [];
      const next = [
        product.id,
        ...(Array.isArray(parsed) ? parsed.filter((pid) => pid !== product.id) : []),
      ].slice(0, 8);
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, [product?.id]);

  if (isLoading && !product) {
    return (
      <div className="w-full bg-[#F4F5F7] min-h-[70vh] py-6 px-3 sm:px-6 lg:px-8">
        <div className="max-w-[1280px] mx-auto space-y-6">
          <div className="h-5 w-56 bg-gray-200 rounded animate-pulse" />
          <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-square w-full bg-gray-100 rounded-lg animate-pulse" />
            </div>
            <div className="lg:col-span-7 space-y-4">
              <div className="h-4 w-32 bg-gray-200 rounded animate-pulse" />
              <div className="h-8 w-3/4 bg-gray-200 rounded animate-pulse" />
              <div className="h-16 w-full bg-gray-100 rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center bg-[#F4F5F7]">
        <Helmet
          title="Product Not Found"
          description="Browse interior materials and hardware from MetaPro Enterprises and Kumar PVC."
          noIndex={true}
        />
        <div className="bg-white p-8 rounded-xl border border-gray-200 max-w-md space-y-4">
          <div className="w-12 h-12 rounded-full bg-gray-100 text-[#08142C] flex items-center justify-center mx-auto">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Product Not Found</h1>
          <p className="text-sm text-gray-600">
            This product could not be found in the current catalogue.
          </p>
          <div className="pt-2">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white font-semibold text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Products</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const businessId = product.businessId || 'metapro';
  const business = getBusinessById(businessId);
  const businessName = business?.name || product.businessName || 'MetaPro Enterprises';
  const businessPhone = business?.phone || '';
  const businessWhatsApp = business?.whatsAppNumber || '';
  const telHref = buildTelHref(businessPhone);

  const rawProductImages =
    product.images && product.images.length > 0 ? product.images : [product.image];
  const images = Array.from(
    new Set(
      rawProductImages
        .filter(Boolean)
        .map((img) => resolveMaterialImage(img, product.category))
    )
  );

  const isAvailable = product.availability === 'Available';
  const existingItem = cart.find((item) => item.product.id === product.id);
  const hasPrice = typeof product.price === 'number' && product.price > 0;

  const enquiryMessage = `Hello ${businessName},\n\nI would like to enquire about:\n• ${product.name} × ${selectedQuantity}${
    product.unit ? ` (${product.unit})` : ''
  }\nCategory: ${product.category}${product.sku ? `\nSKU: ${product.sku}` : ''}${
    hasPrice
      ? `\nIndicative Price: ₹${product.price.toLocaleString('en-IN')}${
          product.unit ? ` / ${product.unit}` : ''
        }`
      : ''
  }\n\nPlease share availability and the latest quotation.`;

  const businessWhatsAppUrl = productService.generateBusinessWhatsAppUrl(
    businessWhatsApp,
    enquiryMessage
  );

  const enteredSpecs = (product.specifications || []).filter(
    (s) => s.label && s.value
  );
  const enteredApplications = (product.applications || []).filter(Boolean);

  // Related products from same category or business
  const configuredRelated = (product.relatedProductIds || [])
    .map((rid) => products.find((p) => p.id === rid || p.slug === rid))
    .filter((p): p is Product => !!p && p.id !== product.id);

  const sameCategoryProducts = products.filter(
    (p) => p.id !== product.id && p.category === product.category
  );

  const sameBusinessFallback = products.filter(
    (p) =>
      p.id !== product.id &&
      p.category !== product.category &&
      (p.businessId || 'metapro') === businessId
  );

  const relatedProducts = Array.from(
    new Set([...configuredRelated, ...sameCategoryProducts, ...sameBusinessFallback])
  ).slice(0, 4);

  const handlePrevImage = () => {
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || images.length <= 1) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    if (Math.abs(deltaX) > 40) {
      if (deltaX < 0) handleNextImage();
      else handlePrevImage();
    }
    touchStartXRef.current = null;
  };

  const handleAddToEnquiry = () => {
    addToCart(product, selectedQuantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/product/${product.slug || product.id}`
      : `/product/${product.slug || product.id}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${product.name} (${businessName})${
      hasPrice
        ? ` — Indicative price ₹${product.price.toLocaleString('en-IN')}${
            product.unit ? ` / ${product.unit}` : ''
          }`
        : ''
    }\n${shareUrl}`
  )}`;

  const canonicalProductPath = `/product/${product.slug || product.id}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const seoDescription = hasPrice
    ? `${product.name} by ${businessName}. Indicative price ₹${product.price.toLocaleString(
        'en-IN'
      )}${product.unit ? ` / ${product.unit}` : ''}. ${product.description}`
    : `${product.name} by ${businessName}. ${product.description}`;

  const productStructuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      sku: product.sku || product.id,
      category: product.category,
      image: images.map((img) => (img.startsWith('http') ? img : `${origin}${img}`)),
      brand: {
        '@type': 'Brand',
        name: businessName,
      },
      ...(hasPrice
        ? {
            offers: {
              '@type': 'Offer',
              url: `${origin}${canonicalProductPath}`,
              priceCurrency: 'INR',
              price: product.price,
              availability: isAvailable
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              seller: { '@type': 'Organization', name: businessName },
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Products', item: `${origin}/products` },
        {
          '@type': 'ListItem',
          position: 3,
          name: product.category,
          item: `${origin}/products?category=${encodeURIComponent(product.category)}`,
        },
        {
          '@type': 'ListItem',
          position: 4,
          name: product.name,
          item: `${origin}${canonicalProductPath}`,
        },
      ],
    },
  ];

  return (
    <div className="w-full bg-[#F4F5F7] text-gray-900 pb-12">
      <Helmet
        title={`${product.name} — ${businessName}`}
        description={seoDescription}
        canonicalPath={canonicalProductPath}
        ogType="product"
        image={images[0]}
        structuredData={productStructuredData}
      />

      {/* 1. Breadcrumbs */}
      <div className="border-b border-gray-200 bg-white py-3 px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Breadcrumb"
          className="max-w-[1280px] mx-auto flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 overflow-x-auto whitespace-nowrap"
        >
          <Link to="/" className="hover:text-[#08142C] text-gray-600 shrink-0">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <Link to="/products" className="hover:text-[#08142C] text-gray-600 shrink-0">
            Products
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <Link
            to={`/products?category=${encodeURIComponent(product.category)}`}
            className="hover:text-[#08142C] text-gray-600 shrink-0"
          >
            {product.category}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-gray-900 font-medium truncate">{product.name}</span>
        </nav>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
        {/* Main Product Section */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
            {/* 2. Image Gallery */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
              <div
                className="relative aspect-4/3 sm:aspect-square w-full rounded-xl overflow-hidden bg-gray-50 border border-gray-200 select-none"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <img
                  src={images[activeImageIndex] || images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onClick={() => setIsLightboxOpen(true)}
                  className="w-full h-full object-cover cursor-zoom-in"
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      aria-label="Previous image"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-gray-200 text-gray-800 flex items-center justify-center shadow-xs cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      aria-label="Next image"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-gray-200 text-gray-800 flex items-center justify-center shadow-xs cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white border border-gray-200 text-gray-800 text-xs font-semibold cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Zoom</span>
                </button>
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`w-16 h-16 rounded-lg border overflow-hidden shrink-0 cursor-pointer ${
                        activeImageIndex === idx
                          ? 'border-[#08142C] ring-2 ring-[#08142C]/20'
                          : 'border-gray-200 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.name} view ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Details Ordered Exactly 3 -> 9 -> 11 */}
            <div className="lg:col-span-7 space-y-5">
              {/* 3. Product Name */}
              <div className="space-y-2 border-b border-gray-100 pb-4">
                <h1 className="text-[clamp(1.375rem,2.6vw,1.875rem)] font-bold text-gray-900 leading-snug">
                  {product.name}
                </h1>

                {/* 4. Business Name */}
                <div className="flex items-center gap-2 flex-wrap text-sm text-gray-600">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#08142C]">
                    <Building2 className="w-4 h-4 text-[#EAB01E]" />
                    {businessName}
                  </span>
                  <span aria-hidden="true" className="text-gray-300">·</span>
                  <span>{product.category}</span>
                  {product.sku && (
                    <>
                      <span aria-hidden="true" className="text-gray-300">·</span>
                      <span className="font-mono text-xs text-gray-500">SKU: {product.sku}</span>
                    </>
                  )}
                </div>
              </div>

              {/* 5. Indicative Price & Unit */}
              <div className="space-y-1.5">
                {hasPrice ? (
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-[clamp(1.5rem,3vw,2rem)] font-bold text-gray-900 tabular-nums">
                      ₹{product.price.toLocaleString('en-IN')}
                    </span>
                    {product.unit && (
                      <span className="text-sm sm:text-base font-medium text-gray-500">
                        / {product.unit}
                      </span>
                    )}
                    <span className="text-xs sm:text-sm text-gray-500">
                      (Indicative price)
                    </span>
                  </div>
                ) : (
                  <p className="text-base font-semibold text-gray-800">
                    Price on enquiry
                  </p>
                )}

                {/* 6. Availability */}
                <p
                  className={`text-sm font-semibold ${
                    isAvailable ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {isAvailable ? 'Available' : 'Out of Stock'}
                </p>

                <p className="text-xs sm:text-sm text-gray-500 leading-relaxed pt-1">
                  Prices may vary depending on quantity, finish, size and current availability. Contact the respective business for the latest quotation.
                </p>
              </div>

              {/* 7. Short Description */}
              {product.description && (
                <div className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-gray-900">Description</h2>
                  <p className="text-[15px] text-gray-700 leading-relaxed">
                    {product.description}
                  </p>
                </div>
              )}

              {/* 8. Applications */}
              {enteredApplications.length > 0 && (
                <div className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-gray-900">Applications</h2>
                  <p className="text-[15px] text-gray-700 leading-relaxed">
                    {enteredApplications.join(' · ')}
                  </p>
                </div>
              )}

              {/* Quantity Selection for Enquiry */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
                <label
                  htmlFor="product-qty-select"
                  className="text-sm font-semibold text-gray-800"
                >
                  Quantity{product.unit ? ` (${product.unit})` : ''}
                </label>
                <div className="inline-flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedQuantity((q) => Math.max(1, q - 1))}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="product-qty-select"
                    type="number"
                    min="1"
                    value={selectedQuantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val > 0) setSelectedQuantity(val);
                    }}
                    className="w-16 text-center py-2 text-sm font-bold text-gray-900 bg-white border-x border-gray-200 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedQuantity((q) => q + 1)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 11. Enquiry Actions */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {businessWhatsAppUrl ? (
                    <a
                      href={businessWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] py-3 px-5 rounded-lg bg-[#25D366] hover:bg-[#1fba59] text-white text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 text-center"
                    >
                      <MessageSquare className="w-4 h-4 shrink-0" />
                      <span>Enquire About This Product</span>
                    </a>
                  ) : (
                    <Link
                      to="/enquiry-list"
                      onClick={() => addToCart(product, selectedQuantity)}
                      className="min-h-[48px] py-3 px-5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 text-center"
                    >
                      <ClipboardList className="w-4 h-4 shrink-0" />
                      <span>Enquire About This Product</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={handleAddToEnquiry}
                    className={`min-h-[48px] py-3 px-5 rounded-lg text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer border ${
                      addedFeedback
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-[#EAB01E] hover:bg-[#d89f15] border-[#EAB01E] text-[#08142C]'
                    }`}
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Added to Enquiry List</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Add to Enquiry List</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowShareMenu((v) => !v)}
                      className="min-h-[44px] px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Product</span>
                    </button>
                    {showShareMenu && (
                      <div className="absolute left-0 top-12 z-20 w-56 bg-white border border-gray-200 rounded-xl shadow-lg p-2 space-y-1">
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="w-full text-left px-3 py-2 rounded-lg text-sm text-gray-800 hover:bg-gray-100 flex items-center gap-2 cursor-pointer"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-600" />
                              <span className="text-emerald-700 font-medium">Link copied</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="w-4 h-4 text-gray-500" />
                              <span>Copy product link</span>
                            </>
                          )}
                        </button>
                        <a
                          href={whatsappShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full text-left px-3 py-2 rounded-lg text-sm text-gray-800 hover:bg-gray-100 flex items-center gap-2"
                        >
                          <MessageSquare className="w-4 h-4 text-[#25D366]" />
                          <span>Share on WhatsApp</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {telHref && (
                    <a
                      href={telHref}
                      className="min-h-[44px] px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-medium inline-flex items-center gap-2"
                    >
                      <Phone className="w-4 h-4 text-[#08142C]" />
                      <span>Call Business ({formatPhoneDisplay(businessPhone)})</span>
                    </a>
                  )}
                </div>

                {existingItem && (
                  <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-800">
                    <span>
                      In your Enquiry List:{' '}
                      <strong className="tabular-nums">
                        {existingItem.quantity} {product.unit || 'units'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCartDrawerOpen(true)}
                      className="font-semibold text-[#08142C] hover:underline cursor-pointer"
                    >
                      Open List
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 9. Specifications */}
        {enteredSpecs.length > 0 && (
          <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 space-y-3">
            <h2 className="text-[clamp(1.125rem,2vw,1.375rem)] font-bold text-gray-900">
              Specifications
            </h2>
            <div className="border border-gray-200 rounded-lg overflow-hidden divide-y divide-gray-200 text-sm">
              {enteredSpecs.map((spec, i) => (
                <div
                  key={`${spec.label}-${i}`}
                  className={`grid grid-cols-12 p-3 ${
                    i % 2 === 0 ? 'bg-gray-50' : 'bg-white'
                  }`}
                >
                  <span className="col-span-5 sm:col-span-4 text-gray-600 font-medium">
                    {spec.label}
                  </span>
                  <span className="col-span-7 sm:col-span-8 text-gray-900 font-medium">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 10. Related Products */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4 pt-2">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-[clamp(1.125rem,2vw,1.375rem)] font-bold text-gray-900">
                Related Products
              </h2>
              <Link
                to={`/products?category=${encodeURIComponent(product.category)}`}
                className="text-sm font-semibold text-[#08142C] hover:underline shrink-0"
              >
                View All
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Modal */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product image zoom"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white rounded-xl overflow-hidden shadow-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Close zoom view"
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white hover:bg-gray-100 text-gray-900 shadow-md cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={images[activeImageIndex] || images[0]}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[82vh] object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};
