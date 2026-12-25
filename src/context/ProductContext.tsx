import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Product,
  ProductFormData,
  CategoryItem,
  BusinessId,
  BusinessProfile,
  BusinessSettingsData,
  SliderConfig,
} from '../types/product';
import {
  productService,
  DEFAULT_BUSINESSES,
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_SLIDER_CONFIG,
  INITIAL_PRODUCTS,
} from '../services/productService';

interface ProductContextType {
  products: Product[];
  featuredProduct: Product | undefined;
  categories: CategoryItem[];
  businesses: BusinessProfile[];
  sliderConfig: SliderConfig;
  settings: BusinessSettingsData;
  isLoading: boolean;
  refreshData: () => Promise<void>;
  getProduct: (idOrSlug: string) => Product | undefined;
  getBusinessById: (id?: string) => BusinessProfile;
  addProduct: (data: ProductFormData) => Promise<Product>;
  updateProduct: (id: string, data: Partial<ProductFormData>) => Promise<Product | null>;
  deleteProduct: (id: string) => Promise<boolean>;
  toggleAvailability: (id: string) => Promise<Product | null>;
  setFeaturedProduct: (id: string) => Promise<Product | null>;
  resetSampleData: () => Promise<void>;
  addCategory: (data: {
    name: string;
    description?: string;
    image?: string;
    active?: boolean;
  }) => Promise<CategoryItem>;
  updateCategory: (id: string, data: Partial<CategoryItem>) => Promise<CategoryItem>;
  deleteCategory: (id: string) => Promise<{
    deleted: boolean;
    deactivated?: boolean;
    message: string;
  }>;
  updateBusiness: (id: BusinessId, data: Partial<BusinessProfile>) => Promise<BusinessProfile>;
  updateSliderConfig: (config: Partial<SliderConfig>) => Promise<SliderConfig>;
  updateSettings: (data: Partial<BusinessSettingsData>) => Promise<BusinessSettingsData>;
  whatsAppNumber: string;
  updateWhatsAppNumber: (num: string) => Promise<void>;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>(DEFAULT_BUSINESSES);
  const [sliderConfig, setSliderConfig] = useState<SliderConfig>(DEFAULT_SLIDER_CONFIG);
  const [settings, setSettings] = useState<BusinessSettingsData>(DEFAULT_BUSINESS_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshData = useCallback(async () => {
    try {
      const [prodList, catList, businessList, sliderData, settingsData] = await Promise.all([
        productService.fetchAllFromApi(),
        productService.fetchCategoriesFromApi().catch(() => []),
        productService.fetchBusinessesFromApi().catch(() => DEFAULT_BUSINESSES),
        productService.fetchSliderConfigFromApi().catch(() => DEFAULT_SLIDER_CONFIG),
        productService.fetchSettingsFromApi().catch(() => DEFAULT_BUSINESS_SETTINGS),
      ]);
      if (prodList.length > 0) {
        setProducts(prodList);
      }
      if (catList.length > 0) {
        setCategories(catList);
      }
      if (businessList.length > 0) {
        setBusinesses(businessList);
      }
      setSliderConfig(sliderData);
      setSettings(settingsData);
    } catch (err) {
      console.warn('Error refreshing catalogue data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Single primary Featured Product from database
  const featuredProduct =
    products.find((p) => p.featured) || products[0];

  const getProduct = (idOrSlug: string): Product | undefined => {
    return products.find(
      (p) => p.id === idOrSlug || p.slug === idOrSlug
    );
  };

  const getBusinessById = (id?: string): BusinessProfile => {
    const cleanId: BusinessId = id === 'kumar-pvc' ? 'kumar-pvc' : 'metapro';
    const match = businesses.find((b) => b.id === cleanId);
    if (match) return match;
    return DEFAULT_BUSINESSES.find((b) => b.id === cleanId) || DEFAULT_BUSINESSES[0];
  };

  const addProduct = async (data: ProductFormData): Promise<Product> => {
    const created = await productService.createInApi(data);
    await refreshData();
    return created;
  };

  const updateProduct = async (
    id: string,
    data: Partial<ProductFormData>
  ): Promise<Product | null> => {
    const updated = await productService.updateInApi(id, data);
    await refreshData();
    return updated;
  };

  const deleteProduct = async (id: string): Promise<boolean> => {
    const ok = await productService.deleteFromApi(id);
    if (ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
    return ok;
  };

  const toggleAvailability = async (id: string): Promise<Product | null> => {
    const updated = await productService.toggleAvailabilityInApi(id);
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    return updated;
  };

  const setFeaturedProduct = async (id: string): Promise<Product | null> => {
    const updated = await productService.setFeaturedInApi(id);
    setProducts((prev) =>
      prev.map((p) => ({
        ...p,
        featured: p.id === id,
      }))
    );
    return updated;
  };

  const resetSampleData = async () => {
    const list = await productService.resetDefaultsInApi();
    setProducts(list);
  };

  const addCategory = async (data: {
    name: string;
    description?: string;
    image?: string;
    active?: boolean;
  }): Promise<CategoryItem> => {
    const created = await productService.createCategoryInApi(data);
    setCategories((prev) => [...prev, created]);
    return created;
  };

  const updateCategory = async (
    id: string,
    data: Partial<CategoryItem>
  ): Promise<CategoryItem> => {
    const updated = await productService.updateCategoryInApi(id, data);
    await refreshData();
    return updated;
  };

  const deleteCategory = async (id: string) => {
    const result = await productService.deleteCategoryFromApi(id);
    await refreshData();
    return result;
  };

  const updateBusiness = async (
    id: BusinessId,
    data: Partial<BusinessProfile>
  ): Promise<BusinessProfile> => {
    const updated = await productService.updateBusinessInApi(id, data);
    setBusinesses((prev) => prev.map((b) => (b.id === id ? updated : b)));
    if (id === 'metapro') {
      setSettings((prev) => ({
        ...prev,
        businessName: updated.name || prev.businessName,
        businessPhone: updated.phone,
        whatsAppNumber: updated.whatsAppNumber,
        businessEmail: updated.email,
        businessAddress: updated.address,
        instagramUrl: updated.instagramUrl,
        facebookUrl: updated.facebookUrl,
        youtubeUrl: updated.youtubeUrl,
        linkedinUrl: updated.linkedinUrl,
      }));
    }
    await refreshData();
    return updated;
  };

  const updateSliderConfig = async (
    config: Partial<SliderConfig>
  ): Promise<SliderConfig> => {
    const updated = await productService.updateSliderConfigInApi(config);
    setSliderConfig(updated);
    return updated;
  };

  const updateSettings = async (
    data: Partial<BusinessSettingsData>
  ): Promise<BusinessSettingsData> => {
    const updated = await productService.updateSettingsInApi(data);
    setSettings(updated);
    return updated;
  };

  const updateWhatsAppNumber = async (num: string) => {
    const clean = num.replace(/[^0-9]/g, '');
    await updateSettings({ whatsAppNumber: clean });
  };

  const metaproBusiness = getBusinessById('metapro');

  return (
    <ProductContext.Provider
      value={{
        products,
        featuredProduct,
        categories,
        businesses,
        sliderConfig,
        settings,
        isLoading,
        refreshData,
        getProduct,
        getBusinessById,
        addProduct,
        updateProduct,
        deleteProduct,
        toggleAvailability,
        setFeaturedProduct,
        resetSampleData,
        addCategory,
        updateCategory,
        deleteCategory,
        updateBusiness,
        updateSliderConfig,
        updateSettings,
        whatsAppNumber: metaproBusiness.whatsAppNumber || settings.whatsAppNumber || '917666323894',
        updateWhatsAppNumber,
      }}
    >
      {children}
    </ProductContext.Provider>
  );
};

export const useProducts = (): ProductContextType => {
  const context = useContext(ProductContext);
  if (!context) {
    throw new Error('useProducts must be used within a ProductProvider');
  }
  return context;
};
