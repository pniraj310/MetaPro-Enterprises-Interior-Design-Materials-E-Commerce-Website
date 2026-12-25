import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useProducts } from '../../context/ProductContext';
import { MetaProLogo } from '../../components/MetaProLogo';
import {
  buildTelHref,
  formatPhoneDisplay,
  METAPRO_BUSINESS_INFO,
  productService,
} from '../../services/productService';
import {
  ArrowLeft,
  MessageSquare,
  Phone,
  Mail,
  MapPin,
  Instagram,
  Facebook,
  Youtube,
  Linkedin,
  ExternalLink,
  Building2,
} from 'lucide-react';

export const AboutUs: React.FC = () => {
  const { settings, businesses } = useProducts();
  const location = useLocation();
  const isContactRoute = location.pathname === '/contact';

  return (
    <div className="w-full bg-[#F4F5F7] text-gray-900 min-h-[75vh] pb-14">
      <Helmet
        title={
          isContactRoute
            ? 'Contact Us — MetaPro Enterprises & Kumar PVC'
            : 'About Us — MetaPro Enterprises & Kumar PVC'
        }
        description={settings.aboutText}
        canonicalPath={isContactRoute ? '/contact' : '/about'}
      />

      {/* Breadcrumb */}
      <div className="border-b border-gray-200 bg-white py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between text-xs sm:text-sm text-gray-500">
          <Link
            to="/"
            className="hover:text-[#08142C] inline-flex items-center gap-1.5 font-medium text-gray-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <span>{isContactRoute ? 'Contact' : 'About'}</span>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
        {/* Intro / About Section */}
        <section className="bg-white rounded-xl border border-gray-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <MetaProLogo
              variant="stacked"
              theme="light"
              size="lg"
              showCornerFrame
              className="w-full max-w-sm"
            />
          </div>
          <div className="lg:col-span-7 space-y-3">
            <h1 className="text-[clamp(1.5rem,3vw,2.125rem)] font-bold text-[#08142C] leading-tight">
              {isContactRoute
                ? 'Contact Our Businesses'
                : settings.heroHeadline || 'Materials That Shape Better Spaces.'}
            </h1>
            <p className="text-[15px] text-gray-700 leading-relaxed">
              {settings.aboutText ||
                'MetaPro Enterprises supplies interior materials, architectural wall and ceiling panels, and installation hardware for residential and commercial spaces.'}
            </p>
            <p className="text-sm text-gray-600">
              Browse products from <strong>MetaPro Enterprises</strong> and{' '}
              <strong>Kumar PVC</strong> and contact the respective business directly for availability and current quotations.
            </p>
          </div>
        </section>

        {/* Separate Business Contact Cards */}
        <section className="space-y-4">
          <h2 className="text-[clamp(1.25rem,2.4vw,1.5rem)] font-bold text-[#08142C]">
            Business Contact Details
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {businesses.map((biz) => {
              const telHref = buildTelHref(biz.phone);
              const waUrl = productService.generateBusinessWhatsAppUrl(
                biz.whatsAppNumber,
                `Hello ${biz.name}, I would like to enquire about your products.`
              );
              const socials = [
                biz.instagramUrl ? { label: 'Instagram', url: biz.instagramUrl, icon: Instagram } : null,
                biz.facebookUrl ? { label: 'Facebook', url: biz.facebookUrl, icon: Facebook } : null,
                biz.youtubeUrl ? { label: 'YouTube', url: biz.youtubeUrl, icon: Youtube } : null,
                biz.linkedinUrl ? { label: 'LinkedIn', url: biz.linkedinUrl, icon: Linkedin } : null,
              ].filter(Boolean) as { label: string; url: string; icon: React.FC<{ className?: string }> }[];

              const hasAnyContact = Boolean(
                biz.phone || biz.whatsAppNumber || biz.email || biz.address || socials.length > 0
              );

              return (
                <article
                  key={biz.id}
                  className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      {biz.logoUrl ? (
                        <img
                          src={biz.logoUrl}
                          alt={biz.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-contain border border-gray-200 bg-white p-1"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-[#08142C] text-[#EAB01E] flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5" />
                        </div>
                      )}
                      <div>
                        <h3 className="text-lg font-bold text-[#08142C]">{biz.name}</h3>
                        {biz.description && (
                          <p className="text-xs sm:text-sm text-gray-600 line-clamp-2 mt-0.5">
                            {biz.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {hasAnyContact ? (
                      <div className="space-y-3 text-sm text-gray-700 border-t border-gray-100 pt-4">
                        {biz.phone && (
                          <div className="flex items-start gap-2.5">
                            <Phone className="w-4 h-4 text-[#08142C] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-xs text-gray-500 block">Phone</span>
                              <a
                                href={telHref || '#'}
                                className="font-medium text-gray-900 hover:underline tabular-nums"
                              >
                                {formatPhoneDisplay(biz.phone)}
                              </a>
                            </div>
                          </div>
                        )}

                        {biz.whatsAppNumber && (
                          <div className="flex items-start gap-2.5">
                            <MessageSquare className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-xs text-gray-500 block">WhatsApp</span>
                              <a
                                href={waUrl || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-gray-900 hover:underline tabular-nums"
                              >
                                {formatPhoneDisplay(biz.whatsAppNumber)}
                              </a>
                            </div>
                          </div>
                        )}

                        {biz.email && (
                          <div className="flex items-start gap-2.5">
                            <Mail className="w-4 h-4 text-[#08142C] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-xs text-gray-500 block">Email</span>
                              <a
                                href={`mailto:${biz.email}`}
                                className="font-medium text-gray-900 hover:underline break-all"
                              >
                                {biz.email}
                              </a>
                            </div>
                          </div>
                        )}

                        {biz.address && (
                          <div className="flex items-start gap-2.5">
                            <MapPin className="w-4 h-4 text-[#08142C] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-xs text-gray-500 block">Address</span>
                              <p className="text-gray-800 leading-relaxed">{biz.address}</p>
                              {biz.id === 'metapro' && (
                                <a
                                  href={METAPRO_BUSINESS_INFO.googleMapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline mt-1"
                                >
                                  <span>Open on Google Maps</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        {socials.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {socials.map((soc) => {
                              const Icon = soc.icon;
                              return (
                                <a
                                  key={soc.label}
                                  href={soc.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-medium text-gray-700"
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                  <span>{soc.label}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="border-t border-gray-100 pt-4 text-sm text-gray-500">
                        Contact details for {biz.name} have not been added yet. You can still browse its products and submit an enquiry from the Enquiry List.
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1fba59] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                    {telHref && (
                      <a
                        href={telHref}
                        className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-semibold inline-flex items-center justify-center gap-2"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Call</span>
                      </a>
                    )}
                    <Link
                      to={`/products?business=${encodeURIComponent(biz.id)}`}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold inline-flex items-center justify-center"
                    >
                      View Products
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
