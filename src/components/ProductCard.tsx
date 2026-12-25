import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../types/product';
import { resolveMaterialImage } from '../assets/materialImages';
import { Layers, ArrowRight } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const [imageError, setImageError] = useState(false);

  const isAvailable = product.availability === 'Available';
  const displayImage = resolveMaterialImage(
    product.images && product.images.length > 0 ? product.images[0] : product.image,
    product.category
  );
  const productUrl = `/product/${product.slug || product.id}`;

  return (
    <article className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all duration-200 flex flex-col h-full overflow-hidden group">
      <Link
        to={productUrl}
        className="relative w-full aspect-[4/3] bg-gray-100 overflow-hidden block border-b border-gray-100"
      >
        {!imageError && displayImage ? (
          <img
            src={displayImage}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            onError={() => setImageError(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-gray-400 bg-gray-50">
            <Layers className="w-7 h-7 text-gray-300 mb-1.5" />
            <span className="text-xs font-medium text-gray-500 text-center line-clamp-2">
              {product.name}
            </span>
          </div>
        )}
      </Link>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">
            {product.businessName} · {product.category}
          </p>

          <Link to={productUrl} className="block group/title">
            <h3 className="text-sm sm:text-[15px] font-semibold text-gray-900 leading-snug group-hover/title:text-[#08142C] transition-colors line-clamp-2 min-h-[38px] sm:min-h-[42px]">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="space-y-2.5 pt-1 border-t border-gray-100">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {product.price > 0 ? (
              <div className="flex items-baseline gap-1">
                <span className="text-base sm:text-lg font-bold text-[#08142C] tabular-nums">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {product.unit && (
                  <span className="text-[11px] sm:text-xs text-gray-500">
                    / {product.unit}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs sm:text-sm font-medium text-gray-500">
                Contact for price
              </span>
            )}

            <span
              className={`text-[11px] font-medium ${
                isAvailable ? 'text-emerald-700' : 'text-gray-500'
              }`}
            >
              {isAvailable ? 'Available' : 'Out of Stock'}
            </span>
          </div>

          <Link
            to={productUrl}
            className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-[#08142C] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#EAB01E] shrink-0" />
          </Link>
        </div>
      </div>
    </article>
  );
};
