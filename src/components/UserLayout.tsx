import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CartDrawer } from './CartDrawer';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductContext';
import { MetaProLogo } from './MetaProLogo';
import { productService } from '../services/productService';
import {
  ClipboardList,
  MessageSquare,
  X,
  Layers,
  LayoutGrid,
  Home,
  Phone,
  Info,
  ChevronRight,
} from 'lucide-react';

export const UserLayout: React.FC = () => {
  const { cart, isCartDrawerOpen } = useCart();
  const { getBusinessById } = useProducts();
  const location = useLocation();

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  useEffect(() => {
    setIsMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileDrawerOpen(false);
      }
    };

    if (isMobileDrawerOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileDrawerOpen]);

  const metapro = getBusinessById('metapro');
  const metaproWhatsAppUrl = productService.generateBusinessWhatsAppUrl(
    metapro.whatsAppNumber,
    `Hello ${metapro.name || 'MetaPro Enterprises'}, I would like to enquire about your products.`
  );

  const isHomeActive = location.pathname === '/';
  const isProductsActive =
    location.pathname.startsWith('/products') ||
    location.pathname.startsWith('/materials') ||
    location.pathname.startsWith('/product');
  const isCategoriesActive = location.pathname === '/categories';
  const isEnquiryActive =
    isCartDrawerOpen ||
    location.pathname === '/enquiry-list' ||
    location.pathname === '/enquiry';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-gray-900 antialiased font-sans pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <Navbar onOpenMobileMenu={() => setIsMobileDrawerOpen(true)} />

      <main className="flex-1 w-full">
        <Outlet />
      </main>

      <Footer />

      <CartDrawer />

      {/* Simple Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 min-h-16 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] px-2 grid grid-cols-4 items-center shadow-[0_-2px_10px_rgba(0,0,0,0.05)]"
      >
        <Link
          to="/"
          className={`flex flex-col items-center justify-center min-h-[48px] rounded-lg transition-colors ${
            isHomeActive ? 'text-[#08142C] font-semibold' : 'text-gray-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] mt-1 leading-none">Home</span>
        </Link>

        <Link
          to="/products"
          className={`flex flex-col items-center justify-center min-h-[48px] rounded-lg transition-colors ${
            isProductsActive ? 'text-[#08142C] font-semibold' : 'text-gray-500'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span className="text-[11px] mt-1 leading-none">Products</span>
        </Link>

        <Link
          to="/categories"
          className={`flex flex-col items-center justify-center min-h-[48px] rounded-lg transition-colors ${
            isCategoriesActive ? 'text-[#08142C] font-semibold' : 'text-gray-500'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[11px] mt-1 leading-none">Categories</span>
        </Link>

        <Link
          to="/enquiry-list"
          className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-lg transition-colors ${
            isEnquiryActive ? 'text-[#08142C] font-semibold' : 'text-gray-500'
          }`}
        >
          <div className="relative">
            <ClipboardList className="w-5 h-5" />
            {cart.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EAB01E] text-[#08142C] font-bold text-[10px] flex items-center justify-center tabular-nums leading-none">
                {cart.length}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-1 leading-none">Enquiry</span>
        </Link>
      </nav>

      {/* Mobile Hamburger Menu Drawer */}
      {isMobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          className="fixed inset-0 z-50 overflow-hidden font-sans"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileDrawerOpen(false)}
          />

          <div className="fixed inset-y-0 left-0 max-w-full flex pr-10">
            <aside className="w-screen max-w-[300px] bg-white text-gray-900 flex flex-col shadow-2xl border-r border-gray-200">
              <div className="bg-[#08142C] text-white px-4 py-4 flex items-center justify-between">
                <Link
                  to="/"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="inline-block"
                >
                  <MetaProLogo variant="full" theme="dark" size="sm" />
                </Link>

                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                <Link
                  to="/"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <Home className="w-4 h-4 text-gray-500" />
                    <span>Home</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>

                <Link
                  to="/products"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <Layers className="w-4 h-4 text-gray-500" />
                    <span>Products</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>

                <Link
                  to="/categories"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <LayoutGrid className="w-4 h-4 text-gray-500" />
                    <span>Categories</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>

                <Link
                  to="/about"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <Info className="w-4 h-4 text-gray-500" />
                    <span>About</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>

                <Link
                  to="/contact"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-gray-500" />
                    <span>Contact</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>

                <Link
                  to="/enquiry-list"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="flex items-center justify-between px-3 min-h-[48px] rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <ClipboardList className="w-4 h-4 text-[#08142C]" />
                    <span>Enquiry List ({cart.length})</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>
              </div>

              {metaproWhatsAppUrl && (
                <div className="p-3.5 border-t border-gray-200 bg-white">
                  <a
                    href={metaproWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Enquire on WhatsApp</span>
                  </a>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </div>
  );
};
