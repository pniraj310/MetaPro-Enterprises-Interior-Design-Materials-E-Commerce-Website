import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { productService } from '../../services/productService';
import { AdminLayout } from '../../components/AdminLayout';
import { resolveMaterialImage } from '../../assets/materialImages';
import {
  Package,
  FolderTree,
  MessageSquareText,
  SlidersHorizontal,
  Building2,
  Plus,
  Edit3,
  Eye,
  ArrowRight,
  Star,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    products,
    categories,
    businesses,
    sliderConfig,
    toggleAvailability,
    setFeaturedProduct,
  } = useProducts();

  const [newEnquiryCount, setNewEnquiryCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    productService
      .fetchEnquiriesFromApi({ status: 'New' })
      .then((list) => {
        if (active) setNewEnquiryCount(list.length);
      })
      .catch(() => {
        if (active) setNewEnquiryCount(0);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalProducts = products.length;
  const availableProducts = products.filter((p) => p.availability === 'Available').length;
  const activeCategoriesCount = categories.filter((c) => c.active !== false).length;
  const sliderSlidesCount = sliderConfig.productIds.length;
  const configuredBusinesses = businesses.filter(
    (b) => b.phone || b.whatsAppNumber || b.email || b.address
  ).length;

  const recentProducts = products.slice(0, 8);

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Overview of MetaPro Enterprises & Kumar PVC products, enquiries, and homepage slider"
      primaryAction={
        <Link
          to="/admin/products/add"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Add Product</span>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Link
            to="/admin/products"
            className="bg-white rounded-xl p-5 border border-gray-200 hover:border-gray-300 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>Total Products</span>
              <Package className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {totalProducts}
            </div>
            <p className="text-xs text-gray-500 mt-1">{availableProducts} available</p>
          </Link>

          <Link
            to="/admin/categories"
            className="bg-white rounded-xl p-5 border border-gray-200 hover:border-gray-300 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>Categories</span>
              <FolderTree className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {activeCategoriesCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">Active groups</p>
          </Link>

          <Link
            to="/admin/enquiries"
            className="bg-white rounded-xl p-5 border border-gray-200 hover:border-gray-300 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>New Enquiries</span>
              <MessageSquareText className="w-4 h-4 text-[#EAB01E]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {newEnquiryCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">Waiting for reply</p>
          </Link>

          <Link
            to="/admin/slider"
            className="bg-white rounded-xl p-5 border border-gray-200 hover:border-gray-300 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>Slider Slides</span>
              <SlidersHorizontal className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {sliderSlidesCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {sliderConfig.enabled ? 'Enabled' : 'Disabled'}
            </p>
          </Link>

          <Link
            to="/admin/settings"
            className="bg-white rounded-xl p-5 border border-gray-200 hover:border-gray-300 transition-colors col-span-2 lg:col-span-1"
          >
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>Businesses</span>
              <Building2 className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
              {configuredBusinesses}/{businesses.length}
            </div>
            <p className="text-xs text-gray-500 mt-1">With contact info</p>
          </Link>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/admin/products/add"
            className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 hover:border-[#08142C] text-sm font-semibold text-[#08142C] flex items-center justify-between gap-2"
          >
            <span>Add Product</span>
            <Plus className="w-4 h-4 text-[#EAB01E]" />
          </Link>
          <Link
            to="/admin/slider"
            className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 hover:border-[#08142C] text-sm font-semibold text-[#08142C] flex items-center justify-between gap-2"
          >
            <span>Manage Slider</span>
            <SlidersHorizontal className="w-4 h-4 text-[#08142C]" />
          </Link>
          <Link
            to="/admin/enquiries"
            className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 hover:border-[#08142C] text-sm font-semibold text-[#08142C] flex items-center justify-between gap-2"
          >
            <span>View Enquiries</span>
            <MessageSquareText className="w-4 h-4 text-[#08142C]" />
          </Link>
          <Link
            to="/admin/settings"
            className="bg-white rounded-xl px-4 py-3.5 border border-gray-200 hover:border-[#08142C] text-sm font-semibold text-[#08142C] flex items-center justify-between gap-2"
          >
            <span>Update Contact Details</span>
            <Building2 className="w-4 h-4 text-[#08142C]" />
          </Link>
        </div>

        {/* Recent Products Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Recent Products</h2>
              <p className="text-xs text-gray-500">
                Change availability, set featured product, or edit details
              </p>
            </div>
            <Link
              to="/admin/products"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline shrink-0"
            >
              <span>View All ({products.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs font-semibold border-b border-gray-200">
                  <th className="py-3 px-5">Product</th>
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Indicative Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Featured</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {recentProducts.map((product) => {
                  const isAvailable = product.availability === 'Available';
                  const img = resolveMaterialImage(product.image, product.category);
                  return (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={img}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0"
                          />
                          <div className="min-w-0 max-w-xs">
                            <div className="font-medium text-gray-900 truncate">
                              {product.name}
                            </div>
                            {product.sku && (
                              <div className="text-xs font-mono text-gray-400">
                                {product.sku}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-gray-700 whitespace-nowrap">
                        {product.businessName || 'MetaPro Enterprises'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600">{product.category}</td>
                      <td className="py-3.5 px-4 tabular-nums text-xs whitespace-nowrap">
                        {product.price > 0 ? (
                          <>
                            <span className="font-semibold text-gray-900">
                              ₹{product.price.toLocaleString('en-IN')}
                            </span>{' '}
                            <span className="text-gray-400">/ {product.unit || 'Unit'}</span>
                          </>
                        ) : (
                          <span className="text-gray-400">Not set</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => toggleAvailability(product.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {isAvailable ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-red-500" />
                          )}
                          <span>{isAvailable ? 'Available' : 'Out of Stock'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => setFeaturedProduct(product.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                            product.featured
                              ? 'bg-amber-50 text-amber-900 border border-amber-300 font-semibold'
                              : 'text-gray-500 hover:text-gray-900 border border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              product.featured
                                ? 'fill-[#EAB01E] text-[#EAB01E]'
                                : 'text-gray-400'
                            }`}
                          />
                          <span>{product.featured ? 'Featured' : 'Set Featured'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/product/${product.slug || product.id}`}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                            title="View Product"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <Link
                            to={`/admin/products/edit/${product.id}`}
                            className="p-1.5 rounded-lg text-gray-700 hover:text-gray-950 hover:bg-gray-100"
                            title="Edit Product"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
