import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Home, Search } from 'lucide-react';
import { SEOHelmet } from '../components/SEOHelmet';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center bg-[#F4F5F7]">
      <SEOHelmet
        title="Page Not Found"
        description="The page or product you requested could not be found."
        noIndex={true}
      />
      <div className="w-14 h-14 rounded-2xl bg-white border border-gray-200 text-[#08142C] flex items-center justify-center mb-4">
        <Search className="w-6 h-6" />
      </div>
      <p className="text-xs font-semibold text-gray-500 mb-1 tabular-nums">404</p>
      <h1 className="text-2xl sm:text-3xl font-bold text-[#08142C] mb-2">
        Page not found
      </h1>
      <p className="text-sm text-gray-600 max-w-md mb-6 leading-relaxed">
        The page or product you are looking for does not exist or may have been moved.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Link
          to="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#08142C] text-white text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Go to Home</span>
        </Link>
        <Link
          to="/products"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-gray-300 text-gray-800 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Browse Products</span>
        </Link>
      </div>
    </div>
  );
};
