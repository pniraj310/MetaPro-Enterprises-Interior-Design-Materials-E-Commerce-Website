import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HelmetProvider } from './components/SEOHelmet';
import { AuthProvider } from './context/AuthContext';
import { ProductProvider } from './context/ProductContext';
import { CartProvider } from './context/CartContext';
import { UserLayout } from './components/UserLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

// Public Customer Showroom Pages
import { Home } from './pages/user/Home';
import { Products } from './pages/user/Products';
import { CategoriesPage } from './pages/user/CategoriesPage';
import { ProductDetails } from './pages/user/ProductDetails';
import { EnquiryListPage } from './pages/user/EnquiryListPage';
import { AboutUs } from './pages/user/AboutUs';

// Owner-Only Admin Panel Pages
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ManageProducts } from './pages/admin/ManageProducts';
import { AdminCategories } from './pages/admin/AdminCategories';
import { AdminEnquiries } from './pages/admin/AdminEnquiries';
import { AdminSlider } from './pages/admin/AdminSlider';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminCustomers } from './pages/admin/AdminCustomers';
import { AdminCustomerHistory } from './pages/admin/AdminCustomerHistory';
import { AdminProjects } from './pages/admin/AdminProjects';
import { AdminProjectDetail } from './pages/admin/AdminProjectDetail';
import { AdminWorkLogs } from './pages/admin/AdminWorkLogs';
import { AdminExpenses } from './pages/admin/AdminExpenses';
import { AdminInvoices } from './pages/admin/AdminInvoices';
import { AdminInvoiceDetail } from './pages/admin/AdminInvoiceDetail';
import { AdminPaymentsLedger } from './pages/admin/AdminPaymentsLedger';

// Fallback Page
import { NotFound } from './pages/NotFound';

import { RouteScrollRestoration } from './components/RouteScrollRestoration';

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <RouteScrollRestoration />
        <AuthProvider>
          <ProductProvider>
            <CartProvider>
              <Routes>
                {/* PUBLIC CUSTOMER SHOWROOM ROUTES */}
                <Route path="/" element={<UserLayout />}>
                  <Route index element={<Home />} />
                  <Route path="products" element={<Products />} />
                  <Route path="materials" element={<Products />} />
                  <Route path="materials/:category" element={<Products />} />
                  <Route path="categories" element={<CategoriesPage />} />
                  <Route path="product/:slug" element={<ProductDetails />} />
                  <Route path="products/:id" element={<ProductDetails />} />
                  <Route path="enquiry" element={<EnquiryListPage />} />
                  <Route path="enquiry-list" element={<EnquiryListPage />} />
                  <Route path="about" element={<AboutUs />} />
                  <Route path="contact" element={<AboutUs />} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                {/* OWNER-ONLY ADMIN PANEL ROUTES */}
                <Route path="/admin/login" element={<AdminLogin />} />

                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/products"
                  element={
                    <ProtectedRoute>
                      <ManageProducts />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/products/add"
                  element={
                    <ProtectedRoute>
                      <ManageProducts />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/products/edit/:id"
                  element={
                    <ProtectedRoute>
                      <ManageProducts />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/categories"
                  element={
                    <ProtectedRoute>
                      <AdminCategories />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/enquiries"
                  element={
                    <ProtectedRoute>
                      <AdminEnquiries />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/slider"
                  element={
                    <ProtectedRoute>
                      <AdminSlider />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/settings"
                  element={
                    <ProtectedRoute>
                      <AdminSettings />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/customers"
                  element={
                    <ProtectedRoute>
                      <AdminCustomers />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/customers/:id"
                  element={
                    <ProtectedRoute>
                      <AdminCustomerHistory />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/projects"
                  element={
                    <ProtectedRoute>
                      <AdminProjects />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/projects/:id"
                  element={
                    <ProtectedRoute>
                      <AdminProjectDetail />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/work-logs"
                  element={
                    <ProtectedRoute>
                      <AdminWorkLogs />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/expenses"
                  element={
                    <ProtectedRoute>
                      <AdminExpenses />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/invoices"
                  element={
                    <ProtectedRoute>
                      <AdminInvoices />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/invoices/:id"
                  element={
                    <ProtectedRoute>
                      <AdminInvoiceDetail />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/payments"
                  element={
                    <ProtectedRoute>
                      <AdminPaymentsLedger />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
              </Routes>
            </CartProvider>
          </ProductProvider>
        </AuthProvider>
      </BrowserRouter>
    </HelmetProvider>
  );
}
