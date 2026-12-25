import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { usePincode } from '../../context/PincodeContext';
import { pincodeService } from '../../services/pincodeService';
import { MetaProLogo } from '../../components/MetaProLogo';
import { ShieldCheck, Eye, EyeOff, ArrowRight, CheckCircle2, Lock, Building, MapPin, Phone, Mail } from 'lucide-react';

export const Register: React.FC = () => {
  const { registerCustomer, isCustomerLoggedIn, customerUser } = useCustomerAuth();
  const { currentPincode, setPincode } = usePincode();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [city, setCity] = useState('Nagpur');
  const [state, setState] = useState('Maharashtra');
  const [pin, setPin] = useState(currentPincode || '440026');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect to account
  React.useEffect(() => {
    if (isCustomerLoggedIn && customerUser) {
      navigate('/account', { replace: true });
    }
  }, [isCustomerLoggedIn, customerUser, navigate]);

  const handlePinChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPin(clean);
    if (pincodeService.isValidPincode(clean)) {
      const details = pincodeService.getPincodeDetails(clean);
      setCity(details.city);
      setState(details.state);
      setPincode(clean);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your full name or site manager name.');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError('Please provide a valid 10-digit mobile number for dispatch alerts.');
      return;
    }
    if (password && confirmPassword && password !== confirmPassword) {
      setError('Passwords do not match. Please verify.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      registerCustomer({
        fullName: fullName.trim(),
        phone: cleanPhone,
        email: email.trim() || `${cleanPhone}@customer.metapro.in`,
        companyName: companyName.trim() || undefined,
        gstin: gstin.trim().toUpperCase() || undefined,
        streetAddress: streetAddress.trim() || undefined,
        city,
        state,
        pincode: pin
      });

      navigate('/account', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 bg-[#F1F3F6] font-sans">
      <Helmet
        title="Create Customer Account — MetaPro Enterprises"
        description="Register for a contractor or trade account at MetaPro Enterprises. Get direct factory pricing, jobsite delivery tracking, and GST tax credit invoices."
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-xl text-center space-y-3">
        <Link to="/" className="inline-block hover:opacity-95 transition-opacity">
          <MetaProLogo variant="full" theme="light" size="md" />
        </Link>
        <h1 className="text-xl sm:text-2xl font-black text-[#0B1528] tracking-tight">
          Create Your MetaPro Account
        </h1>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Join architects, interior contractors, and property owners sourcing factory-direct wall panels and hardware
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white py-8 px-5 sm:px-8 shadow-sm rounded-2xl border border-slate-200 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Full Name / Contact Person *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rajesh Sharma"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  10-Digit Mobile Number *
                </label>
                <div className="relative flex">
                  <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-300 bg-slate-100 text-slate-600 text-xs font-bold select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="9876543210"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-r-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Address (for GST Invoices & Dispatch Updates)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contractor@domain.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
              />
            </div>

            {/* Company Name & GSTIN */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Company / Firm Name (Optional)
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Sharma Interiors"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  GSTIN (for 18% Input Tax Credit)
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="e.g. 27AAAAA0000A1Z5"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                />
              </div>
            </div>

            {/* Delivery Site / Address & PIN */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Primary Jobsite or Office Delivery Address
              </label>
              <textarea
                rows={2}
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="Plot / Unit No, Road, Landmark, Industrial Area"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  PIN Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => handlePinChange(e.target.value)}
                  placeholder="440026"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  State
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] outline-hidden"
                />
              </div>
            </div>

            {/* Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] outline-hidden"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 bg-[#FF9F00] hover:bg-[#F39000] text-gray-950 font-bold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border border-[#f09600] disabled:opacity-50"
              >
                <span>{isLoading ? 'Creating Account...' : 'Complete Registration'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-600">
              Already have a MetaPro account?{' '}
              <Link to="/login" className="font-bold text-[#2874F0] hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500">
          <p>
            By registering, you agree to MetaPro Enterprises' commercial supply terms and privacy policy.
          </p>
        </div>
      </div>
    </div>
  );
};
