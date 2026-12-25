import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from '../../components/SEOHelmet';
import { MetaProLogo } from '../../components/MetaProLogo';
import { ArrowLeft, Mail, CheckCircle2, Phone, ShieldCheck } from 'lucide-react';

export const ForgotPassword: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 600);
  };

  return (
    <div className="min-h-[80vh] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 bg-[#F1F3F6] font-sans">
      <Helmet
        title="Reset Password — MetaPro Enterprises"
        description="Reset your MetaPro customer account password to regain access to your trade orders and quotations."
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <Link to="/" className="inline-block hover:opacity-95 transition-opacity">
          <MetaProLogo variant="full" theme="light" size="md" />
        </Link>
        <h1 className="text-xl sm:text-2xl font-black text-[#0B1528] tracking-tight">
          Password Assistance
        </h1>
        <p className="text-xs text-slate-600">
          Enter your registered email address or mobile phone number to receive verification instructions.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-5 sm:px-8 shadow-sm rounded-2xl border border-slate-200 space-y-5">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Instructions Sent</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  If an account exists matching <strong className="text-slate-900">{identifier}</strong>, you will receive password reset instructions via SMS / Email shortly.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF9F00] text-gray-950 font-bold text-xs shadow-xs hover:bg-[#F39000]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Return to Sign In</span>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mobile Number or Email Address *
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. 9876543210 or yourname@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#FF9F00] focus:border-[#FF9F00] outline-hidden transition-all"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-[#FF9F00] hover:bg-[#F39000] text-gray-950 font-bold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border border-[#f09600] disabled:opacity-50"
              >
                <span>{loading ? 'Sending Instructions...' : 'Send Reset Link'}</span>
              </button>

              <div className="pt-2 border-t border-slate-100 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-[#2874F0] hover:underline font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
