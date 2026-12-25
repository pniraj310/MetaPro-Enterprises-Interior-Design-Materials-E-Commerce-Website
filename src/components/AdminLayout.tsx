import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MetaProLogo } from './MetaProLogo';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Users,
  Hammer,
  CalendarCheck2,
  ReceiptIndianRupee,
  FileText,
  Wallet,
  MessageSquareText,
  SlidersHorizontal,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  primaryAction?: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  title,
  subtitle,
  primaryAction,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { logout, adminUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    {
      label: 'Dashboard',
      path: '/admin/dashboard',
      icon: LayoutDashboard,
      isActive: location.pathname === '/admin/dashboard',
    },
    {
      label: 'Products',
      path: '/admin/products',
      icon: Package,
      isActive: location.pathname.startsWith('/admin/products'),
    },
    {
      label: 'Categories',
      path: '/admin/categories',
      icon: FolderTree,
      isActive: location.pathname.startsWith('/admin/categories'),
    },
    {
      label: 'Customers',
      path: '/admin/customers',
      icon: Users,
      isActive: location.pathname.startsWith('/admin/customers'),
    },
    {
      label: 'Site Projects',
      path: '/admin/projects',
      icon: Hammer,
      isActive: location.pathname.startsWith('/admin/projects'),
    },
    {
      label: 'Work Logs',
      path: '/admin/work-logs',
      icon: CalendarCheck2,
      isActive: location.pathname.startsWith('/admin/work-logs'),
    },
    {
      label: 'Expenses',
      path: '/admin/expenses',
      icon: ReceiptIndianRupee,
      isActive: location.pathname.startsWith('/admin/expenses'),
    },
    {
      label: 'Invoices & Bills',
      path: '/admin/invoices',
      icon: FileText,
      isActive: location.pathname.startsWith('/admin/invoices'),
    },
    {
      label: 'Payments',
      path: '/admin/payments',
      icon: Wallet,
      isActive: location.pathname.startsWith('/admin/payments'),
    },
    {
      label: 'Enquiries',
      path: '/admin/enquiries',
      icon: MessageSquareText,
      isActive: location.pathname.startsWith('/admin/enquiries'),
    },
    {
      label: 'Homepage Slider',
      path: '/admin/slider',
      icon: SlidersHorizontal,
      isActive: location.pathname.startsWith('/admin/slider'),
    },
    {
      label: 'Business Settings',
      path: '/admin/settings',
      icon: Settings,
      isActive: location.pathname.startsWith('/admin/settings'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-gray-900 flex font-sans">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#08142C] text-white flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
            <Link to="/admin/dashboard" className="inline-flex items-center">
              <MetaProLogo variant="compact" theme="dark" size="xs" />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-3 border-b border-white/10 bg-white/5 shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#EAB01E] block">
              Business Management
            </span>
            <span className="text-xs text-gray-300 truncate block mt-0.5">
              {adminUser || 'Dheeraj Patel'}
            </span>
          </div>

          <nav className="px-3 py-3 space-y-0.5 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    item.isActive
                      ? 'bg-white/15 text-[#EAB01E] font-semibold'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 border-t border-white/10 space-y-1.5 shrink-0">
          <Link
            to="/"
            className="w-full py-2 px-3.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 text-xs font-medium flex items-center justify-between transition-colors"
          >
            <span>Open Public Website</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#EAB01E]" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3.5 rounded-lg text-red-300 hover:bg-red-500/15 hover:text-red-200 text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-200 sticky top-0 z-30 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-[#08142C] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-gray-500 truncate hidden sm:block">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">{primaryAction}</div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
};
