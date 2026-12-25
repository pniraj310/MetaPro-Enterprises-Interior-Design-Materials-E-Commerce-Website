import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { MetaProLogo } from '../../components/MetaProLogo';
import { Eye, EyeOff, ArrowRight, Lock } from 'lucide-react';

export const Login: React.FC = () => {
  const { loginCustomer, isCustomerLoggedIn, customerUser } = useCustomerAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/account';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect
  React.useEffect(() => {
    if (isCustomerLoggedIn && customerUser) {
      navigate(redirect, { replace: true });
    }
  }, [isCustomerLoggedIn, customerUser, navigate, redirect]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your mobile number or registered email.');
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      const success = loginCustomer(identifier.trim(), password, rememberMe);
      if (success) {
        navigate(redirect, { replace: true });
      } else {
        setError('Login failed. Please verify your details.');
      }
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 bg-[#F1F3F6] font-sans">
      <Helmet
        title="Customer Sign In — MetaPro Enterprises"
        description="Sign in to your MetaPro customer account to track orders, manage GST billing, and view past material enquiries."
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2.5">
        <Link to="/" className="inline-block hover:opacity-95 transition-opacity">
          <MetaProLogo variant="full" theme="light" size="md" />
        </Link>
        <h1 className="text-xl sm:text-2xl font-black text-[#0B1528] tracking-tight">
          Sign In to Your Account
        </h1>
        <p className="text-xs text-slate-600">
          Access your architectural material orders, GST invoices, and dispatch status
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white p-6 sm:p-7 shadow-sm rounded-2xl border border-slate-200 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Mobile Number or Email *
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. 9876543210 or contractor@domain.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                autoFocus
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-slate-700"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#2874F0] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-[#FF9F00] focus:ring-[#FF9F00] border-slate-300 cursor-pointer"
                />
                <span className="text-xs text-slate-600 select-none">Remember this device</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 bg-[#FF9F00] hover:bg-[#F39000] text-gray-950 font-bold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border border-[#f09600] disabled:opacity-50"
            >
              <span>{isLoading ? 'Signing In...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-600">
              New to MetaPro Enterprises?{' '}
              <Link to="/register" className="font-bold text-[#2874F0] hover:underline">
                Create an Account
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-5 text-center text-xs text-slate-500 space-y-1">
          <p>
            Commercial showroom · Kamptee Road, Nagpur, Maharashtra
          </p>
          <p className="text-[11px] text-slate-400">
            Secure 256-bit SSL encrypted connection
          </p>
        </div>
      </div>
    </div>
  );
};
