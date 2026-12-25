import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { MetaProLogo } from './MetaProLogo';
import { ClipboardList, Menu, X, Check, Search } from 'lucide-react';

export interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Products', to: '/products' },
  { label: 'Categories', to: '/categories' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const [searchInput, setSearchInput] = useState('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const { cart, setIsCartDrawerOpen, toastMessage } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('search');
    if (q !== null) {
      setSearchInput(q);
    }
  }, [location.search]);

  useEffect(() => {
    if (isMobileSearchOpen) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
    }
  }, [isMobileSearchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchInput.trim();
    setIsMobileSearchOpen(false);
    if (clean) {
      navigate(`/products?search=${encodeURIComponent(clean)}`);
    } else {
      navigate('/products');
    }
  };

  const isLinkActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to === '/products') {
      return (
        location.pathname === '/products' ||
        location.pathname.startsWith('/materials') ||
        location.pathname.startsWith('/product')
      );
    }
    return location.pathname === to;
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-gray-200 font-sans">
      {toastMessage && (
        <div className="bg-[#08142C] text-white text-xs py-2 px-4 text-center flex items-center justify-center gap-2">
          <Check className="w-3.5 h-3.5 text-[#EAB01E] shrink-0" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setIsCartDrawerOpen(true)}
            className="ml-1 font-semibold text-[#EAB01E] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            View Enquiry List ({cart.length})
          </button>
        </div>
      )}

      <div className="site-container h-16 flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-6">
        {/* Mobile Menu Button + Brand Logo */}
        <div className="flex items-center gap-1 sm:gap-3 min-w-0 shrink-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-gray-800 hover:bg-gray-100 active:bg-gray-200 transition-colors cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <Link
            to="/"
            className="inline-flex items-center hover:opacity-90 transition-opacity shrink-0 origin-left scale-[0.84] min-[375px]:scale-[0.94] sm:scale-100"
            aria-label="MetaPro Enterprises Home"
          >
            <MetaProLogo variant="full" theme="light" size="sm" />
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 shrink-0">
          {NAV_LINKS.map((link) => {
            const active = isLinkActive(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm transition-colors whitespace-nowrap shrink-0 py-1 ${
                  active
                    ? 'text-[#08142C] font-semibold border-b-2 border-[#EAB01E]'
                    : 'text-gray-600 hover:text-[#08142C] font-medium border-b-2 border-transparent'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Search + Enquiry List */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 lg:flex-1 lg:justify-end">
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center w-full max-w-[280px] lg:max-w-[380px] xl:max-w-[460px] rounded-lg border border-gray-300 focus-within:border-[#08142C] bg-gray-50 focus-within:bg-white overflow-hidden transition-colors"
            role="search"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products, PVC panels, WPC panels, hardware..."
              aria-label="Search products"
              className="w-full pl-3.5 pr-2 py-2 bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-2 text-gray-600 hover:text-[#08142C] hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen((v) => !v)}
            className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label={isMobileSearchOpen ? 'Close search' : 'Open search'}
          >
            {isMobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          {/* Enquiry List Button */}
          <Link
            to="/enquiry-list"
            className="inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] md:min-h-0 md:px-3.5 md:py-2 rounded-lg border border-gray-300 hover:border-[#08142C] bg-white text-[#08142C] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 relative"
            aria-label={`Enquiry List (${cart.length} items)`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Enquiry List</span>
            {cart.length > 0 ? (
              <span className="absolute -top-1 -right-1 sm:static sm:px-1.5 sm:py-0.5 min-w-[18px] h-[18px] sm:h-auto rounded-full sm:rounded-md bg-[#EAB01E] text-[#08142C] text-[11px] font-bold flex items-center justify-center tabular-nums leading-none">
                {cart.length}
              </span>
            ) : (
              <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-500 text-[11px] font-semibold tabular-nums leading-none">
                0
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {isMobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 pt-1 bg-white border-t border-gray-100">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center rounded-lg border border-gray-300 focus-within:border-[#08142C] bg-gray-50 focus-within:bg-white overflow-hidden"
            role="search"
          >
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products, PVC panels, WPC panels, hardware..."
              aria-label="Search products"
              className="w-full pl-3.5 pr-2 py-2.5 bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 min-h-[44px] bg-[#08142C] text-white font-semibold text-sm shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      )}
    </header>
  );
};
