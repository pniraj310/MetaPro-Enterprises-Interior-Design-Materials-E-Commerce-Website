import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useProducts } from '../../context/ProductContext';
import { ProductCard } from '../../components/ProductCard';
import { CATEGORIES } from '../../services/productService';
import { Search, PackageX, ChevronRight, X } from 'lucide-react';

export const Products: React.FC = () => {
  const { products, categories, businesses } = useProducts();
  const [searchParams, setSearchParams] = useSearchParams();
  const { category: routeCategoryParam } = useParams<{ category?: string }>();
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBusiness, setSelectedBusiness] = useState<'all' | 'metapro' | 'kumar-pvc'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available_only'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_low' | 'price_high' | 'name'>('featured');

  const activeProducts = useMemo(
    () => products.filter((p) => p.active !== false),
    [products]
  );

  const categoryTabs = useMemo(() => {
    const activeCats = categories.filter((c) => c.active !== false);
    if (activeCats.length > 0) {
      return ['All', ...activeCats.map((c) => c.name)];
    }
    return CATEGORIES;
  }, [categories]);

  useEffect(() => {
    const decodedRouteCat = routeCategoryParam
      ? decodeURIComponent(routeCategoryParam)
      : null;
    const queryCat = searchParams.get('category');

    const requestedCat = decodedRouteCat || queryCat;
    if (requestedCat) {
      const matched = categories.find(
        (c) =>
          c.name.toLowerCase() === requestedCat.toLowerCase() ||
          c.slug.toLowerCase() === requestedCat.toLowerCase()
      );
      setSelectedCategory(matched ? matched.name : requestedCat);
    } else {
      setSelectedCategory('All');
    }

    const searchParam = searchParams.get('search');
    if (searchParam !== null) {
      setSearchTerm(searchParam);
    }

    const bParam = searchParams.get('business');
    if (bParam === 'metapro' || bParam === 'kumar-pvc') {
      setSelectedBusiness(bParam);
    } else {
      setSelectedBusiness('all');
    }
  }, [routeCategoryParam, searchParams, categories]);

  const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    if (routeCategoryParam) {
      if (cat === 'All') {
        navigate('/products');
      } else {
        navigate(`/products?category=${encodeURIComponent(cat)}`);
      }
      return;
    }
    const newParams = new URLSearchParams(searchParams);
    if (cat === 'All') {
      newParams.delete('category');
    } else {
      newParams.set('category', cat);
    }
    setSearchParams(newParams);
  };

  const handleBusinessSelect = (bId: 'all' | 'metapro' | 'kumar-pvc') => {
    setSelectedBusiness(bId);
    const newParams = new URLSearchParams(searchParams);
    if (bId === 'all') {
      newParams.delete('business');
    } else {
      newParams.set('business', bId);
    }
    setSearchParams(newParams);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('All');
    setSelectedBusiness('all');
    setAvailabilityFilter('all');
    setSortBy('featured');
    if (routeCategoryParam) {
      navigate('/products');
    } else {
      setSearchParams({});
    }
  };

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    selectedCategory !== 'All' ||
    selectedBusiness !== 'all' ||
    availabilityFilter !== 'all';

  const filteredProducts = useMemo(() => {
    let list = activeProducts.filter((product) => {
      const query = searchTerm.trim().toLowerCase();
      const matchesSearch =
        query === '' ||
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.businessName.toLowerCase().includes(query) ||
        (product.sku && product.sku.toLowerCase().includes(query));

      const matchesCategory =
        selectedCategory === 'All' ||
        product.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchesBusiness =
        selectedBusiness === 'all' || product.businessId === selectedBusiness;

      const matchesAvailability =
        availabilityFilter === 'all' || product.availability === 'Available';

      return matchesSearch && matchesCategory && matchesBusiness && matchesAvailability;
    });

    if (sortBy === 'price_low') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_high') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [activeProducts, searchTerm, selectedCategory, selectedBusiness, availabilityFilter, sortBy]);

  const activeCategoryObj = categories.find(
    (c) => c.name.toLowerCase() === selectedCategory.toLowerCase()
  );
  const catalogueSeoTitle =
    selectedCategory === 'All'
      ? 'Products Catalogue | MetaPro Enterprises & Kumar PVC'
      : `${selectedCategory} | MetaPro Enterprises & Kumar PVC`;
  const catalogueSeoDescription =
    activeCategoryObj?.description ||
    `Explore ${
      selectedCategory === 'All'
        ? 'interior wall panels, fluted panels, WPC panels, ceiling solutions, and hardware'
        : selectedCategory
    } from MetaPro Enterprises and Kumar PVC.`;

  return (
    <div className="w-full bg-[#F4F5F7] min-h-screen font-sans pb-12">
      <Helmet
        title={catalogueSeoTitle}
        description={catalogueSeoDescription}
        canonicalPath="/products"
      />

      {/* Breadcrumb */}
      <div className="border-b border-gray-200 bg-white py-2.5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4 text-xs text-gray-500">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 truncate">
            <Link to="/" className="hover:text-[#08142C] text-gray-600 transition-colors shrink-0">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="text-gray-900 font-semibold truncate">
              {selectedCategory === 'All' ? 'Products' : selectedCategory}
            </span>
          </nav>

          <span className="text-gray-500 font-medium tabular-nums shrink-0">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
          </span>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-5">
        {/* Heading + Single Search Bar + Business Filter */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#08142C] tracking-tight">
                {selectedCategory === 'All' ? 'Products' : selectedCategory}
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'product' : 'products'} shown · Prices shown are indicative
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
              <div className="relative flex items-center bg-gray-50 rounded-lg border border-gray-300 focus-within:border-[#08142C] focus-within:bg-white overflow-hidden sm:w-72">
                <Search className="w-4 h-4 text-gray-400 ml-3 shrink-0" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search products or SKU..."
                  aria-label="Search products"
                  className="w-full px-2.5 py-2.5 text-sm text-gray-900 bg-transparent focus:outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="p-2 text-gray-400 hover:text-gray-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort products"
                className="px-3 min-h-[42px] rounded-lg border border-gray-300 bg-white text-sm text-gray-800 focus:outline-none focus:border-[#08142C] cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>
          </div>

          {/* Business Filter & Availability */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => handleBusinessSelect('all')}
                className={`px-3.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedBusiness === 'all'
                    ? 'bg-[#08142C] text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Businesses
              </button>
              {businesses
                .filter((b) => b.active !== false)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleBusinessSelect(b.id)}
                    className={`px-3.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedBusiness === b.id
                        ? 'bg-[#08142C] text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs sm:text-sm text-gray-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={availabilityFilter === 'available_only'}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.checked ? 'available_only' : 'all')
                  }
                  className="rounded border-gray-300 text-[#08142C] focus:ring-[#08142C]"
                />
                <span>Available only</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs sm:text-sm font-semibold text-[#08142C] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Category Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {categoryTabs.map((cat) => {
              const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategorySelect(cat)}
                  className={`px-3.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EAB01E]/20 border-[#EAB01E] text-[#08142C] font-semibold'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl p-10 text-center border border-gray-200 max-w-md mx-auto my-8 space-y-4">
            <PackageX className="w-10 h-10 text-gray-300 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-gray-900">
                No products match your filters
              </h2>
              <p className="text-sm text-gray-500">
                Try another search term, switch business filter, or clear all filters to browse everything.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#08142C] text-white font-semibold text-sm hover:bg-slate-800 cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
