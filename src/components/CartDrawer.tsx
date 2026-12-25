import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductContext';
import { resolveMaterialImage } from '../assets/materialImages';
import { BusinessId, CartItem } from '../types/product';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ClipboardList,
  ArrowRight,
  Building2,
} from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItems,
  } = useCart();

  const { getBusinessById } = useProducts();

  const groups = useMemo(() => {
    const map = new Map<
      BusinessId,
      { businessId: BusinessId; businessName: string; items: CartItem[] }
    >();
    for (const item of cart) {
      const bId: BusinessId = item.product.businessId || 'metapro';
      const profile = getBusinessById(bId);
      const bName = profile?.name || item.product.businessName || 'MetaPro Enterprises';
      const existing = map.get(bId);
      if (existing) existing.items.push(item);
      else map.set(bId, { businessId: bId, businessName: bName, items: [item] });
    }
    return Array.from(map.values());
  }, [cart, getBusinessById]);

  if (!isCartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => setIsCartDrawerOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enquiry List"
          className="w-screen max-w-md bg-[#F4F5F7] text-gray-900 flex flex-col shadow-2xl"
        >
          {/* Header */}
          <div className="bg-[#08142C] text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ClipboardList className="w-5 h-5 text-[#EAB01E]" />
              <div>
                <h2 className="text-base font-bold text-white">Enquiry List</h2>
                <p className="text-xs text-gray-300 tabular-nums">
                  {cart.length} {cart.length === 1 ? 'product' : 'products'} · {totalItems}{' '}
                  {totalItems === 1 ? 'unit' : 'units'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCartDrawerOpen(false)}
              className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close Enquiry List"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {cart.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center border border-gray-200 space-y-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-gray-900">
                    Your Enquiry List is empty
                  </h3>
                  <p className="text-sm text-gray-600">
                    Browse products and add the items you want to enquire about.
                  </p>
                </div>
                <Link
                  to="/products"
                  onClick={() => setIsCartDrawerOpen(false)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold"
                >
                  <span>Browse Products</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.businessId}
                  className="bg-white rounded-xl border border-gray-200 overflow-hidden"
                >
                  <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#EAB01E] shrink-0" />
                    <span className="text-xs font-bold text-[#08142C] truncate">
                      {group.businessName}
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {group.items.map(({ product, quantity }) => {
                      const imgSrc = resolveMaterialImage(product.image, product.category);
                      return (
                        <div key={product.id} className="p-3.5 flex gap-3">
                          <img
                            src={imgSrc}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 object-cover rounded-lg border border-gray-200 shrink-0 bg-gray-50"
                          />
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/product/${product.slug || product.id}`}
                                onClick={() => setIsCartDrawerOpen(false)}
                                className="text-sm font-semibold text-gray-900 hover:text-[#08142C] line-clamp-2 leading-snug"
                              >
                                {product.name}
                              </Link>
                              <button
                                type="button"
                                onClick={() => removeFromCart(product.id)}
                                className="p-1 text-gray-400 hover:text-red-600 cursor-pointer shrink-0"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center border border-gray-300 rounded-md bg-white">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(product.id, quantity - 1)}
                                  className="px-2 py-1 text-gray-700 hover:bg-gray-100 cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-2.5 text-xs font-semibold tabular-nums">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(product.id, quantity + 1)}
                                  className="px-2 py-1 text-gray-700 hover:bg-gray-100 cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              {product.price > 0 && (
                                <span className="text-xs font-semibold text-gray-700 tabular-nums">
                                  ₹{product.price.toLocaleString('en-IN')}
                                  {product.unit ? ` / ${product.unit}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {cart.length > 0 && (
            <div className="bg-white border-t border-gray-200 p-4 space-y-2.5">
              <Link
                to="/enquiry-list"
                onClick={() => setIsCartDrawerOpen(false)}
                className="w-full min-h-[46px] px-4 py-3 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>Open Enquiry List & Submit</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={clearCart}
                className="w-full py-1.5 text-xs text-gray-500 hover:text-red-600 font-medium cursor-pointer"
              >
                Clear List
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
