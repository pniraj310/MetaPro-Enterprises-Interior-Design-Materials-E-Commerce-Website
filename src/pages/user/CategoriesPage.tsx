import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { SEOHelmet } from '../../components/SEOHelmet';
import { useProducts } from '../../context/ProductContext';

export const CategoriesPage: React.FC = () => {
  const { categories, products, isLoading } = useProducts();

  const activeCategories = categories.filter((c) => c.active !== false);

  const getProductCount = (catName: string) =>
    products.filter((p) => p.active !== false && p.category === catName).length;

  return (
    <div className="bg-[#F4F5F7] min-h-[75vh] font-sans">
      <SEOHelmet
        title="Product Categories | MetaPro Enterprises & Kumar PVC"
        description="Browse product categories across wall panels, fluted panels, WPC panels, ceiling solutions, fasteners, and installation accessories."
      />

      <div className="site-container py-8 sm:py-12">
        <div className="max-w-2xl mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#08142C] tracking-tight">
            Browse Categories
          </h1>
          <p className="text-sm sm:text-base text-gray-600 mt-2 leading-relaxed">
            Choose a category below to explore available products from MetaPro Enterprises and Kumar PVC.
          </p>
        </div>

        {isLoading && activeCategories.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-gray-200" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : activeCategories.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
            <Layers className="w-8 h-8 text-gray-400 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-gray-900">
              No categories available yet
            </h2>
            <p className="text-sm text-gray-500 mt-1 mb-5">
              You can browse all active products directly in our catalogue.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#08142C] text-white text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              <span>View All Products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-5">
            {activeCategories.map((cat) => {
              const count = getProductCount(cat.name);
              return (
                <Link
                  key={cat.id}
                  to={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="group bg-white rounded-xl border border-gray-200 hover:border-gray-300 overflow-hidden transition-all hover:shadow-sm flex flex-col"
                >
                  <div className="aspect-[4/3] bg-gray-100 overflow-hidden relative">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <Layers className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h2 className="text-sm sm:text-base font-semibold text-gray-900 group-hover:text-[#08142C] line-clamp-2 leading-snug">
                        {cat.name}
                      </h2>
                      {cat.description && (
                        <p className="hidden sm:block text-xs text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">
                          {cat.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-500">
                      <span className="tabular-nums">
                        {count} {count === 1 ? 'product' : 'products'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#08142C] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
