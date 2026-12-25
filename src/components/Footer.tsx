import React from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, MapPin, Phone, Mail, ChevronUp } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useCart } from '../context/CartContext';
import { MetaProLogo } from './MetaProLogo';
import {
  buildTelHref,
  formatPhoneDisplay,
  productService,
} from '../services/productService';

export const Footer: React.FC = () => {
  const { businesses } = useProducts();
  const { cart } = useCart();

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer className="w-full font-sans mt-auto">
      <button
        type="button"
        onClick={scrollToTop}
        className="w-full bg-[#10203F] hover:bg-[#172B52] text-gray-200 text-xs font-medium py-3 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5"
      >
        <ChevronUp className="w-4 h-4" />
        <span>Back to top</span>
      </button>

      <div className="bg-[#08142C] text-gray-300">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-white/10">
            {/* Brand Summary */}
            <div className="space-y-3">
              <Link to="/" className="inline-block">
                <MetaProLogo variant="full" theme="dark" size="sm" />
              </Link>
              <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
                Interior materials, wall panels, ceiling solutions and hardware for residential and commercial spaces.
              </p>
            </div>

            {/* Navigation Links */}
            <div className="space-y-2.5">
              <h4 className="text-white text-xs font-semibold uppercase tracking-wider">
                Explore
              </h4>
              <ul className="space-y-2 text-xs text-gray-400">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/products" className="hover:text-white transition-colors">
                    Products
                  </Link>
                </li>
                <li>
                  <Link to="/categories" className="hover:text-white transition-colors">
                    Categories
                  </Link>
                </li>
                <li>
                  <Link to="/enquiry-list" className="hover:text-white transition-colors">
                    Enquiry List ({cart.length})
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            {/* Configured Business Contacts (MetaPro Enterprises & Kumar PVC) */}
            {businesses
              .filter((b) => b.active !== false)
              .map((business) => {
                const displayPhone = formatPhoneDisplay(business.phone);
                const telHref = buildTelHref(business.phone);
                const displayWa = formatPhoneDisplay(business.whatsAppNumber);
                const waUrl = productService.generateBusinessWhatsAppUrl(
                  business.whatsAppNumber,
                  `Hello ${business.name}, I would like to enquire about your products.`
                );
                const hasAnyContact =
                  Boolean(displayPhone) ||
                  Boolean(displayWa) ||
                  Boolean(business.email) ||
                  Boolean(business.address);

                return (
                  <div key={business.id} className="space-y-2.5">
                    <h4 className="text-white text-xs font-semibold uppercase tracking-wider">
                      {business.name}
                    </h4>

                    {hasAnyContact ? (
                      <div className="space-y-2 text-xs text-gray-400">
                        {business.address && (
                          <div className="flex items-start gap-2 leading-relaxed">
                            <MapPin className="w-3.5 h-3.5 text-[#EAB01E] shrink-0 mt-0.5" />
                            <span>{business.address}</span>
                          </div>
                        )}
                        {displayPhone && telHref && (
                          <a
                            href={telHref}
                            className="flex items-center gap-2 hover:text-white transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#EAB01E] shrink-0" />
                            <span className="tabular-nums">{displayPhone}</span>
                          </a>
                        )}
                        {business.email && (
                          <a
                            href={`mailto:${business.email}`}
                            className="flex items-center gap-2 hover:text-white transition-colors break-all"
                          >
                            <Mail className="w-3.5 h-3.5 text-[#EAB01E] shrink-0" />
                            <span>{business.email}</span>
                          </a>
                        )}
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-semibold transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp {displayWa ? displayWa : ''}</span>
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500">
                        Contact details can be updated by the administrator.
                      </p>
                    )}
                  </div>
                );
              })}
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-500">
            <span>
              © {new Date().getFullYear()} MetaPro Enterprises & Kumar PVC. All rights reserved.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
