export type UserRole = 'manager' | 'kitchen' | 'cashier';

export interface StaffUser {
  id: number;
  name: string;
  username: string;
  email: string | null;
  role: UserRole;
  role_label_ar: string;
  role_label_en: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

export interface Category {
  id: number;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  sort_order: number;
  is_active: boolean;
  items_count?: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface MenuItem {
  id: number;
  category_id: number;
  category?: {
    id: number;
    name_ar: string;
    name_en: string;
  };
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  price: number;
  image_path: string | null;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface RestaurantTable {
  id: number;
  table_number: string;
  label_ar: string | null;
  label_en: string | null;
  seats_count: number;
  qr_token: string;
  qr_url: string;
  is_active: boolean;
  has_open_session?: boolean;
  open_session_code?: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface RestaurantSettings {
  id: number;
  restaurant_name_ar: string;
  restaurant_name_en: string;
  currency_code: string;
  currency_symbol_ar: string;
  currency_symbol_en: string;
  water_tissues_name_ar: string;
  water_tissues_name_en: string;
  water_tissues_price: number;
  tax_enabled: boolean;
  tax_rate: number;
  service_charge_enabled: boolean;
  service_charge_rate: number;
  server_base_url: string;
  invoice_footer_ar: string | null;
  invoice_footer_en: string | null;
  updated_at: string | null;
}

export interface ApiErrorShape {
  message?: string;
  error_code?: string;
  errors?: Record<string, string[]>;
}

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'served' | 'cancelled';

export interface OrderItemLine {
  id: number;
  menu_item_id: number | null;
  name_ar: string;
  name_en: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  is_mandatory_addon: boolean;
  notes: string | null;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  table_session_id: number;
  table_id: number;
  table?: {
    id: number;
    table_number: string;
    label_ar: string | null;
    label_en: string | null;
  };
  session_code?: string | null;
  idempotency_key: string;
  status: OrderStatus;
  status_label_ar: string;
  status_label_en: string;
  includes_water_tissues: boolean;
  water_tissues_amount: number;
  items_subtotal: number;
  order_total: number;
  customer_notes: string | null;
  cancel_reason: string | null;
  items: OrderItemLine[];
  preparing_at: string | null;
  ready_at: string | null;
  served_at: string | null;
  cancelled_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface CustomerRestaurantInfo {
  name_ar: string;
  name_en: string;
  currency_code: string;
  currency_symbol_ar: string;
  currency_symbol_en: string;
  water_tissues_name_ar: string;
  water_tissues_name_en: string;
  water_tissues_price: number;
  tax_enabled: boolean;
  tax_rate: number;
  service_charge_enabled: boolean;
  service_charge_rate: number;
}

export interface CustomerCategory extends Pick<Category, 'id' | 'name_ar' | 'name_en' | 'description_ar' | 'description_en' | 'sort_order'> {
  items: MenuItem[];
}

export interface CustomerMenuResponse {
  restaurant: CustomerRestaurantInfo;
  table: {
    id: number;
    table_number: string;
    label_ar: string | null;
    label_en: string | null;
  };
  session: {
    has_open_session: boolean;
    session_code: string | null;
    water_tissues_charged: boolean;
    water_tissues_price_snapshot: number;
    orders_count: number;
  };
  categories: CustomerCategory[];
}

export interface SessionTotals {
  items_subtotal: number;
  water_tissues_amount: number;
  tax_rate: number;
  tax_amount: number;
  service_charge_rate: number;
  service_charge_amount: number;
  grand_total: number;
}

export interface CustomerSessionResponse {
  has_open_session: boolean;
  session: {
    id: number;
    session_code: string;
    status: 'open' | 'closed';
    water_tissues_charged: boolean;
    water_tissues_price_snapshot: number;
    opened_at: string | null;
  } | null;
  orders: OrderRecord[];
  totals: SessionTotals | null;
}

export interface TableSessionSummary {
  id: number;
  session_code: string;
  status: 'open' | 'closed';
  opened_at: string | null;
  table: {
    id: number;
    table_number: string;
    label_ar: string | null;
    label_en: string | null;
    seats_count: number;
    is_active: boolean;
  };
  orders: OrderRecord[];
  totals: SessionTotals;
}
