import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Product,
  CartItem,
  BusinessId,
  Order,
  OrderCustomerDetails,
  EnquiryRecord,
} from '../types/product';
import { productService } from '../services/productService';

export interface EnquiryCustomerDetails {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  projectType: string;
  notes: string;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  clearCartByBusiness: (businessId: BusinessId) => void;
  totalItems: number;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;

  // Enquiry List specific state & helpers
  enquiryDetails: EnquiryCustomerDetails;
  setEnquiryDetails: React.Dispatch<React.SetStateAction<EnquiryCustomerDetails>>;
  getFormattedWhatsAppMessage: (items?: CartItem[], businessName?: string, referenceNumber?: string) => string;
  getWhatsAppEnquiryUrl: (whatsAppNumber?: string, items?: CartItem[], businessName?: string, referenceNumber?: string) => string | null;
  recordEnquirySubmission: (options?: {
    businessId?: BusinessId;
    items?: CartItem[];
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    projectType?: string;
    notes?: string;
  }) => Promise<{ enquiry: EnquiryRecord; enquiries: EnquiryRecord[] } | null>;
  submittedEnquiries: EnquiryRecord[];

  // Legacy compatibility properties (kept minimal to avoid breaking unused files)
  buyNowProduct: { product: Product; quantity: number } | null;
  triggerBuyNow: (product: Product, quantity?: number) => void;
  closeBuyNow: () => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  placeOrder: (customer: OrderCustomerDetails, directProduct?: { product: Product; quantity: number }) => Order;
  recentOrders: Order[];
  getOrderById: (orderId: string) => Order | undefined;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CART_STORAGE_KEY = 'metapro_enquiry_list_v1';
const ENQUIRY_DETAILS_KEY = 'metapro_enquiry_details_v1';

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [enquiryDetails, setEnquiryDetails] = useState<EnquiryCustomerDetails>(() => {
    try {
      const saved = localStorage.getItem(ENQUIRY_DETAILS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          customerName: parsed?.customerName || '',
          customerPhone: parsed?.customerPhone || '',
          customerEmail: parsed?.customerEmail || '',
          projectType: parsed?.projectType || '',
          notes: parsed?.notes || '',
        };
      }
    } catch {
      // ignore
    }
    return {
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      projectType: '',
      notes: '',
    };
  });

  const [submittedEnquiries, setSubmittedEnquiries] = useState<EnquiryRecord[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [buyNowProduct, setBuyNowProduct] = useState<{ product: Product; quantity: number } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.error('Failed to save enquiry list to localStorage', e);
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ENQUIRY_DETAILS_KEY, JSON.stringify(enquiryDetails));
    } catch (e) {
      console.error('Failed to save enquiry details', e);
    }
  }, [enquiryDetails]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const addToCart = (product: Product, quantity = 1) => {
    const validQty = Math.max(1, Math.round(Number(quantity) || 1));
    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.product.id === product.id);
      if (existing) {
        return prevCart.map((item) =>
          item.product.id === product.id
            ? { ...item, product, quantity: item.quantity + validQty }
            : item
        );
      }
      return [...prevCart, { product, quantity: validQty }];
    });
    showToast(`Added "${product.name}" to your Enquiry List`);
  };

  const removeFromCart = (productId: string) => {
    setCart((prevCart) => prevCart.filter((item) => item.product.id !== productId));
    showToast('Removed product from Enquiry List');
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prevCart) =>
      prevCart.map((item) =>
        item.product.id === productId ? { ...item, quantity: Math.round(quantity) } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const clearCartByBusiness = (businessId: BusinessId) => {
    setCart((prev) =>
      prev.filter((item) => (item.product.businessId || 'metapro') !== businessId)
    );
  };

  const triggerBuyNow = (product: Product, quantity = 1) => {
    addToCart(product, quantity);
    setIsCartDrawerOpen(true);
  };

  const closeBuyNow = () => {
    setBuyNowProduct(null);
    setIsCheckoutOpen(false);
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce(
    (sum, item) => sum + (item.product.price > 0 ? item.product.price * item.quantity : 0),
    0
  );
  const deliveryFee = 0;
  const totalAmount = subtotal;

  const getFormattedWhatsAppMessage = (
    items?: CartItem[],
    businessName?: string,
    referenceNumber?: string
  ) => {
    return productService.formatEnquiryListMessage(items ?? cart, {
      businessName,
      referenceNumber,
      customerName: enquiryDetails.customerName,
      customerPhone: enquiryDetails.customerPhone,
      projectType: enquiryDetails.projectType,
      notes: enquiryDetails.notes,
    });
  };

  const getWhatsAppEnquiryUrl = (
    whatsAppNumber?: string,
    items?: CartItem[],
    businessName?: string,
    referenceNumber?: string
  ): string | null => {
    return productService.generateEnquiryListWhatsAppUrl(
      items ?? cart,
      {
        businessName,
        referenceNumber,
        customerName: enquiryDetails.customerName,
        customerPhone: enquiryDetails.customerPhone,
        projectType: enquiryDetails.projectType,
        notes: enquiryDetails.notes,
      },
      whatsAppNumber
    );
  };

  const recordEnquirySubmission = async (options?: {
    businessId?: BusinessId;
    items?: CartItem[];
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    projectType?: string;
    notes?: string;
  }): Promise<{ enquiry: EnquiryRecord; enquiries: EnquiryRecord[] } | null> => {
    const itemsToSubmit = options?.items ?? cart;
    if (!itemsToSubmit || itemsToSubmit.length === 0) return null;

    const result = await productService.saveEnquiryRecord({
      businessId: options?.businessId,
      customerName: options?.customerName ?? enquiryDetails.customerName,
      customerPhone: options?.customerPhone ?? enquiryDetails.customerPhone,
      customerEmail: options?.customerEmail ?? enquiryDetails.customerEmail,
      projectType: options?.projectType ?? enquiryDetails.projectType,
      notes: options?.notes ?? enquiryDetails.notes,
      items: itemsToSubmit,
    });
    if (result?.enquiries?.length) {
      setSubmittedEnquiries((prev) => [...result.enquiries, ...prev]);
    }
    return result;
  };

  const placeOrder = (
    customer: OrderCustomerDetails,
    directProduct?: { product: Product; quantity: number }
  ): Order => {
    const itemsToOrder: CartItem[] = directProduct
      ? [{ product: directProduct.product, quantity: directProduct.quantity }]
      : [...cart];
    const orderSubtotal = itemsToOrder.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );
    const newOrder: Order = {
      id: `MP-ENQ-${Date.now().toString().slice(-6)}`,
      items: itemsToOrder,
      totalAmount: orderSubtotal,
      customer,
      createdAt: new Date().toISOString(),
      status: 'Confirmed',
    };
    setRecentOrders((prev) => [newOrder, ...prev]);
    if (!directProduct) clearCart();
    setBuyNowProduct(null);
    return newOrder;
  };

  const getOrderById = (orderId: string): Order | undefined => {
    if (!orderId) return undefined;
    const cleanId = orderId.trim().toUpperCase();
    return recentOrders.find((o) => o.id.toUpperCase() === cleanId);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        clearCartByBusiness,
        totalItems,
        subtotal,
        deliveryFee,
        totalAmount,
        isCartDrawerOpen,
        setIsCartDrawerOpen,
        enquiryDetails,
        setEnquiryDetails,
        getFormattedWhatsAppMessage,
        getWhatsAppEnquiryUrl,
        recordEnquirySubmission,
        submittedEnquiries,
        buyNowProduct,
        triggerBuyNow,
        closeBuyNow,
        isCheckoutOpen,
        setIsCheckoutOpen,
        placeOrder,
        recentOrders,
        getOrderById,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
