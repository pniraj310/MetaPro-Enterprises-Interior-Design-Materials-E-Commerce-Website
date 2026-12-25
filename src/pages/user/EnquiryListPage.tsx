import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useCart } from '../../context/CartContext';
import { useProducts } from '../../context/ProductContext';
import { resolveMaterialImage } from '../../assets/materialImages';
import { productService } from '../../services/productService';
import { BusinessId, CartItem, EnquiryRecord } from '../../types/product';
import {
  ClipboardList,
  Trash2,
  Plus,
  Minus,
  MessageSquare,
  Check,
  ArrowRight,
  Building2,
  Send,
  AlertCircle,
} from 'lucide-react';

interface SubmittedGroupResult {
  businessId: BusinessId;
  businessName: string;
  record: EnquiryRecord;
  items: CartItem[];
  whatsAppUrl: string | null;
}

export const EnquiryListPage: React.FC = () => {
  const {
    cart,
    removeFromCart,
    updateQuantity,
    clearCart,
    clearCartByBusiness,
    enquiryDetails,
    setEnquiryDetails,
    recordEnquirySubmission,
  } = useCart();

  const { getBusinessById } = useProducts();

  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedResults, setSubmittedResults] = useState<SubmittedGroupResult[]>([]);

  // Strictly group enquiry items by business so enquiries are never mixed
  const businessGroups = useMemo(() => {
    const map = new Map<
      BusinessId,
      { businessId: BusinessId; businessName: string; items: CartItem[] }
    >();

    for (const item of cart) {
      const bId: BusinessId = item.product.businessId || 'metapro';
      const profile = getBusinessById(bId);
      const bName = profile?.name || item.product.businessName || 'MetaPro Enterprises';
      const existing = map.get(bId);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(bId, { businessId: bId, businessName: bName, items: [item] });
      }
    }

    return Array.from(map.values());
  }, [cart, getBusinessById]);

  const handleSubmitGroup = async (group: {
    businessId: BusinessId;
    businessName: string;
    items: CartItem[];
  }) => {
    setErrorMessage(null);
    setSubmittingKey(group.businessId);
    try {
      const result = await recordEnquirySubmission({
        businessId: group.businessId,
        items: group.items,
        customerName: enquiryDetails.customerName,
        customerPhone: enquiryDetails.customerPhone,
        customerEmail: enquiryDetails.customerEmail,
        notes: enquiryDetails.notes,
      });

      if (result?.enquiry) {
        const profile = getBusinessById(group.businessId);
        const waUrl = productService.generateEnquiryListWhatsAppUrl(
          group.items,
          {
            businessName: group.businessName,
            referenceNumber: result.enquiry.referenceNumber,
            customerName: enquiryDetails.customerName,
            customerPhone: enquiryDetails.customerPhone,
            notes: enquiryDetails.notes,
          },
          profile?.whatsAppNumber
        );

        setSubmittedResults((prev) => [
          {
            businessId: group.businessId,
            businessName: group.businessName,
            record: result.enquiry,
            items: group.items,
            whatsAppUrl: waUrl,
          },
          ...prev,
        ]);
        clearCartByBusiness(group.businessId);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not submit your enquiry. Please try again.');
    } finally {
      setSubmittingKey(null);
    }
  };

  const handleSubmitAllGroups = async () => {
    setErrorMessage(null);
    setSubmittingKey('all');
    try {
      const newResults: SubmittedGroupResult[] = [];
      for (const group of businessGroups) {
        const result = await recordEnquirySubmission({
          businessId: group.businessId,
          items: group.items,
          customerName: enquiryDetails.customerName,
          customerPhone: enquiryDetails.customerPhone,
          customerEmail: enquiryDetails.customerEmail,
          notes: enquiryDetails.notes,
        });
        if (result?.enquiry) {
          const profile = getBusinessById(group.businessId);
          const waUrl = productService.generateEnquiryListWhatsAppUrl(
            group.items,
            {
              businessName: group.businessName,
              referenceNumber: result.enquiry.referenceNumber,
              customerName: enquiryDetails.customerName,
              customerPhone: enquiryDetails.customerPhone,
              notes: enquiryDetails.notes,
            },
            profile?.whatsAppNumber
          );
          newResults.push({
            businessId: group.businessId,
            businessName: group.businessName,
            record: result.enquiry,
            items: group.items,
            whatsAppUrl: waUrl,
          });
        }
      }
      if (newResults.length > 0) {
        setSubmittedResults((prev) => [...newResults, ...prev]);
        clearCart();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not submit your enquiries. Please try again.');
    } finally {
      setSubmittingKey(null);
    }
  };

  return (
    <div className="w-full bg-[#F4F5F7] min-h-[75vh] py-8 sm:py-10">
      <Helmet
        title="Enquiry List — MetaPro Enterprises & Kumar PVC"
        description="Review your selected products and submit an enquiry directly to the respective business."
        canonicalPath="/enquiry-list"
      />

      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200 pb-5">
          <div className="space-y-1.5">
            <h1 className="text-[clamp(1.5rem,3vw,2rem)] font-bold text-[#08142C]">
              Enquiry List
            </h1>
            <p className="text-sm sm:text-[15px] text-gray-600">
              Products are grouped by business so each enquiry goes directly to the right team. No account required.
            </p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 text-sm font-semibold text-gray-800 shrink-0 self-start sm:self-auto"
          >
            <span>Browse Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Success confirmations */}
        {submittedResults.length > 0 && (
          <div className="space-y-3">
            {submittedResults.map((res, idx) => (
              <div
                key={`${res.record.referenceNumber || res.record.id}-${idx}`}
                className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm sm:text-base">
                    <Check className="w-5 h-5 shrink-0" />
                    <span>Your enquiry has been submitted successfully.</span>
                  </div>
                  <p className="text-sm text-emerald-900">
                    Business: <strong>{res.businessName}</strong>
                    {res.record.referenceNumber && (
                      <>
                        {' · '}Reference:{' '}
                        <span className="font-mono font-semibold">
                          {res.record.referenceNumber}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                {res.whatsAppUrl && (
                  <a
                    href={res.whatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1fba59] text-white text-sm font-semibold shrink-0"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Continue on WhatsApp</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {errorMessage && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {cart.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center mx-auto">
              <ClipboardList className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">Your Enquiry List is empty</h2>
            <p className="text-sm text-gray-600 max-w-md mx-auto">
              Add products from MetaPro Enterprises or Kumar PVC to send a single enquiry to each business.
            </p>
            <div className="pt-2">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold"
              >
                <span>Explore Products</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Items strictly grouped by business */}
            <div className="lg:col-span-7 space-y-5">
              {businessGroups.map((group) => (
                <section
                  key={group.businessId}
                  className="bg-white rounded-xl border border-gray-200 overflow-hidden"
                >
                  <div className="px-4 sm:px-5 py-3.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Building2 className="w-4 h-4 text-[#EAB01E] shrink-0" />
                      <h2 className="text-sm sm:text-base font-bold text-[#08142C] truncate">
                        {group.businessName}
                      </h2>
                      <span className="text-xs text-gray-500 shrink-0">
                        ({group.items.length} {group.items.length === 1 ? 'item' : 'items'})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => clearCartByBusiness(group.businessId)}
                      className="text-xs text-gray-500 hover:text-red-600 font-medium cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="divide-y divide-gray-200">
                    {group.items.map(({ product, quantity }) => {
                      const imgSrc = resolveMaterialImage(product.image, product.category);
                      const hasPrice = typeof product.price === 'number' && product.price > 0;
                      return (
                        <div
                          key={product.id}
                          className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                        >
                          <Link
                            to={`/product/${product.slug || product.id}`}
                            className="w-20 h-20 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0"
                          >
                            <img
                              src={imgSrc}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </Link>

                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="text-xs text-gray-500">{product.category}</p>
                            <Link
                              to={`/product/${product.slug || product.id}`}
                              className="text-sm sm:text-[15px] font-semibold text-gray-900 hover:text-[#08142C] block leading-snug"
                            >
                              {product.name}
                            </Link>
                            {hasPrice && (
                              <p className="text-xs sm:text-sm text-gray-600 tabular-nums">
                                ₹{product.price.toLocaleString('en-IN')}
                                {product.unit ? ` / ${product.unit}` : ''}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                            <div className="inline-flex items-center border border-gray-300 rounded-lg bg-white">
                              <button
                                type="button"
                                onClick={() => updateQuantity(product.id, quantity - 1)}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-sm font-semibold text-gray-900 tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(product.id, quantity + 1)}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(product.id)}
                              className="p-2 text-gray-400 hover:text-red-600 cursor-pointer"
                              aria-label="Remove product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {businessGroups.length > 1 && (
                    <div className="px-4 sm:px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end">
                      <button
                        type="button"
                        disabled={submittingKey !== null}
                        onClick={() => handleSubmitGroup(group)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {submittingKey === group.businessId
                            ? 'Submitting...'
                            : `Submit to ${group.businessName}`}
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              ))}
            </div>

            {/* Right: Optional Contact Details & Submit */}
            <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#08142C]">
                  Your Details (Optional)
                </h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  Leave your name or phone so the business team can reply with the latest quotation.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="enq-name"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Name
                  </label>
                  <input
                    id="enq-name"
                    type="text"
                    value={enquiryDetails.customerName}
                    onChange={(e) =>
                      setEnquiryDetails((prev) => ({
                        ...prev,
                        customerName: e.target.value,
                      }))
                    }
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enq-phone"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Phone or WhatsApp
                  </label>
                  <input
                    id="enq-phone"
                    type="tel"
                    value={enquiryDetails.customerPhone}
                    onChange={(e) =>
                      setEnquiryDetails((prev) => ({
                        ...prev,
                        customerPhone: e.target.value,
                      }))
                    }
                    placeholder="Mobile number"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enq-email"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="enq-email"
                    type="email"
                    value={enquiryDetails.customerEmail || ''}
                    onChange={(e) =>
                      setEnquiryDetails((prev) => ({
                        ...prev,
                        customerEmail: e.target.value,
                      }))
                    }
                    placeholder="Email address (optional)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enq-notes"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Message
                  </label>
                  <textarea
                    id="enq-notes"
                    rows={3}
                    value={enquiryDetails.notes}
                    onChange={(e) =>
                      setEnquiryDetails((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Preferred finish, size, location or any questions"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={submittingKey !== null}
                onClick={
                  businessGroups.length === 1
                    ? () => handleSubmitGroup(businessGroups[0])
                    : handleSubmitAllGroups
                }
                className="w-full min-h-[48px] px-5 py-3 rounded-lg bg-[#08142C] hover:bg-[#0f2447] disabled:opacity-60 text-white text-[15px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingKey !== null
                    ? 'Submitting Enquiry...'
                    : businessGroups.length === 1
                    ? `Submit Enquiry to ${businessGroups[0].businessName}`
                    : `Submit ${businessGroups.length} Separate Enquiries`}
                </span>
              </button>

              <p className="text-xs text-gray-500 leading-relaxed">
                Prices may vary depending on quantity, finish, size and current availability. Contact the respective business for the latest quotation.
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
