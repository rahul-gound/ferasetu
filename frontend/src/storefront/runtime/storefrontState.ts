import type { ShopProduct, ProductVariant } from '../../types/template';

export interface CartItem extends ShopProduct {
  quantity: number;
  cart_key?: string;
  variant_id?: string;
  variant_title?: string;
  variant?: ProductVariant;
  selected_options?: Record<string, string>;
}

export interface AppliedDiscountInfo {
  code: string | null;
  totalDiscount: number;
  totalDiscountMinor: number;
  productDiscount: number;
  orderDiscount: number;
  shippingDiscount: number;
  effectiveShipping: number;
  finalPayable: number;
  discountsApplied: Array<{
    id: string;
    title: string;
    type: string;
    method: 'code' | 'automatic';
    code?: string | null;
    amountMinor: number;
  }>;
  savingsMessage?: string;
}

export interface OrderSuccessData {
  id: string;
  invoice: string;
  deliveryCode: string;
  paymentOtp?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  total?: number;
  subtotal?: number;
  deliveryFee?: number;
  discount?: number;
  discountMinor?: number;
  discountsApplied?: any[];
  deliveryAddress?: string;
  deliveryType?: 'pickup' | 'delivery';
  items?: Array<{ name: string; quantity: number; price: number }>;
  emailStatus?: string;
  emailSent?: boolean;
  trackingToken?: string;
}

export interface CheckoutFormData {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryType: 'pickup' | 'delivery';
  paymentMethod: 'offline' | 'online';
  notes?: string;
}

export interface StorefrontCustomer {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  address?: string;
  organization_id?: string;
}

export interface CustomerOrder {
  id: string;
  invoice_number?: string;
  total: number;
  subtotal?: number;
  delivery_fee?: number;
  status: string;
  payment_status: string;
  delivery_address?: string;
  delivery_type?: string;
  items: any[];
  created_at: string;
  cancellation_status?: string;
  cancellation_reason?: string;
  refunded_amount_minor?: number;
  delivery_code?: string;
  notes?: string;
  return_status?: string;
}

export interface StorefrontContextValue {
  shopId: string;
  shopName: string;
  shopPhone: string;
  shopLogo?: string;
  currency: string;
  currencySymbol: string;
  products: ShopProduct[];
  categories: string[];
  isService?: boolean;
  businessType?: 'retail' | 'service';

  // Cart
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addToCart: (product: ShopProduct, quantity?: number, variant?: ProductVariant) => void;
  updateCartQuantity: (itemKey: string, delta: number) => void;
  removeFromCart: (itemKey: string) => void;
  clearCart: () => void;

  // Product Modal / Detail
  selectedProduct: ShopProduct | null;
  openProductModal: (product: ShopProduct) => void;
  closeProductModal: () => void;

  // Filter & Search
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filteredProducts: ShopProduct[];

  // Checkout & Order
  isSubmittingOrder: boolean;
  orderSuccess: OrderSuccessData | null;
  clearOrderSuccess: () => void;
  submitOrder: (formData: CheckoutFormData) => Promise<boolean>;

  // Discounts & Promotional Pricing
  appliedDiscount: AppliedDiscountInfo | null;
  discountCodeInput: string;
  setDiscountCodeInput: (code: string) => void;
  isApplyingDiscount: boolean;
  discountError: string | null;
  applyDiscountCode: (codeToApply?: string) => Promise<{ success: boolean; error?: string }>;
  removeDiscountCode: () => void;

  // Customer Authentication & Account
  customer: StorefrontCustomer | null;
  isCustomerAuthOpen: boolean;
  customerAuthInitialTab: 'login' | 'register';
  openCustomerAuth: (tab?: 'login' | 'register') => void;
  closeCustomerAuth: () => void;
  isCustomerAccountOpen: boolean;
  openCustomerAccount: () => void;
  closeCustomerAccount: () => void;
  loginCustomer: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  registerCustomer: (data: { email: string; password: string; name?: string; phone?: string }) => Promise<{ success: boolean; error?: string }>;
  logoutCustomer: () => Promise<void>;
  customerOrders: CustomerOrder[];
  fetchCustomerOrders: () => Promise<void>;
  selectedCustomerOrder: CustomerOrder | null;
  setSelectedCustomerOrder: (order: CustomerOrder | null | ((prev: CustomerOrder | null) => CustomerOrder | null)) => void;

  // WhatsApp helpers
  openWhatsAppInquiry: (product: ShopProduct) => void;
  openWhatsAppCartOrder: (notes?: string) => void;

  // Merchant Pre-populated / Shared Order Link
  sharedOrderInfo?: {
    isPreloaded: boolean;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  } | null;
}

