import { apiClient } from './client';
import type {
  Category,
  CustomerMenuResponse,
  CustomerSessionResponse,
  MenuItem,
  OrderRecord,
  RestaurantSettings,
  RestaurantTable,
  StaffUser,
  TableSessionSummary,
  UserRole,
} from '../types/api';

export interface LoginResponse {
  token: string;
  token_type: string;
  user: StaffUser;
}

export const authApi = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const res = await apiClient.post<LoginResponse>('/auth/login', {
      username,
      password,
      device_name: 'admin-dashboard-web',
    });
    return res.data;
  },
  async me(): Promise<StaffUser> {
    const res = await apiClient.get<{ user: StaffUser }>('/auth/me');
    return res.data.user;
  },
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },
};

export interface CategoryPayload {
  name_ar: string;
  name_en: string;
  description_ar?: string | null;
  description_en?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface MenuItemPayload {
  category_id: number;
  name_ar: string;
  name_en: string;
  description_ar?: string | null;
  description_en?: string | null;
  price: number;
  is_available: boolean;
  sort_order: number;
  image?: File | null;
  remove_image?: boolean;
}

export interface TablePayload {
  table_number: string;
  label_ar?: string | null;
  label_en?: string | null;
  seats_count: number;
  is_active: boolean;
}

export interface StaffPayload {
  name: string;
  username: string;
  email?: string | null;
  role: UserRole;
  is_active: boolean;
  password?: string;
}

function buildMenuItemFormData(payload: MenuItemPayload, method?: 'PUT'): FormData {
  const form = new FormData();
  if (method) {
    form.append('_method', method);
  }
  form.append('category_id', String(payload.category_id));
  form.append('name_ar', payload.name_ar);
  form.append('name_en', payload.name_en);
  form.append('description_ar', payload.description_ar ?? '');
  form.append('description_en', payload.description_en ?? '');
  form.append('price', String(payload.price));
  form.append('is_available', payload.is_available ? '1' : '0');
  form.append('sort_order', String(payload.sort_order));
  if (payload.remove_image) {
    form.append('remove_image', '1');
  }
  if (payload.image) {
    form.append('image', payload.image);
  }
  return form;
}

export const adminApi = {
  // Categories
  async getCategories(search = ''): Promise<Category[]> {
    const res = await apiClient.get<{ data: Category[] }>('/admin/categories', {
      params: search ? { search } : undefined,
    });
    return res.data.data;
  },
  async createCategory(payload: CategoryPayload): Promise<Category> {
    const res = await apiClient.post<{ data: Category }>('/admin/categories', payload);
    return res.data.data;
  },
  async updateCategory(id: number, payload: CategoryPayload): Promise<Category> {
    const res = await apiClient.put<{ data: Category }>(`/admin/categories/${id}`, payload);
    return res.data.data;
  },
  async deleteCategory(id: number): Promise<void> {
    await apiClient.delete(`/admin/categories/${id}`);
  },

  // Menu items
  async getItems(params?: { category_id?: number; availability?: string; search?: string }): Promise<MenuItem[]> {
    const res = await apiClient.get<{ data: MenuItem[] }>('/admin/items', { params });
    return res.data.data;
  },
  async createItem(payload: MenuItemPayload): Promise<MenuItem> {
    const form = buildMenuItemFormData(payload);
    const res = await apiClient.post<{ data: MenuItem }>('/admin/items', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  async updateItem(id: number, payload: MenuItemPayload): Promise<MenuItem> {
    // Use POST + _method=PUT so PHP parses multipart/form-data image uploads reliably
    const form = buildMenuItemFormData(payload, 'PUT');
    const res = await apiClient.post<{ data: MenuItem }>(`/admin/items/${id}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  async toggleItemAvailability(id: number): Promise<MenuItem> {
    const res = await apiClient.patch<{ data: MenuItem }>(`/admin/items/${id}/availability`);
    return res.data.data;
  },
  async deleteItem(id: number): Promise<void> {
    await apiClient.delete(`/admin/items/${id}`);
  },

  // Tables & QR
  async getTables(): Promise<RestaurantTable[]> {
    const res = await apiClient.get<{ data: RestaurantTable[] }>('/admin/tables');
    return res.data.data;
  },
  async createTable(payload: TablePayload): Promise<RestaurantTable> {
    const res = await apiClient.post<{ data: RestaurantTable }>('/admin/tables', payload);
    return res.data.data;
  },
  async updateTable(id: number, payload: TablePayload): Promise<RestaurantTable> {
    const res = await apiClient.put<{ data: RestaurantTable }>(`/admin/tables/${id}`, payload);
    return res.data.data;
  },
  async regenerateTableQr(id: number): Promise<RestaurantTable> {
    const res = await apiClient.post<{ data: RestaurantTable }>(`/admin/tables/${id}/regenerate-qr`);
    return res.data.data;
  },
  async deleteTable(id: number): Promise<void> {
    await apiClient.delete(`/admin/tables/${id}`);
  },

  // Staff
  async getStaff(params?: { role?: string; search?: string }): Promise<StaffUser[]> {
    const res = await apiClient.get<{ data: StaffUser[] }>('/admin/staff', { params });
    return res.data.data;
  },
  async createStaff(payload: StaffPayload): Promise<StaffUser> {
    const res = await apiClient.post<{ data: StaffUser }>('/admin/staff', payload);
    return res.data.data;
  },
  async updateStaff(id: number, payload: StaffPayload): Promise<StaffUser> {
    const res = await apiClient.put<{ data: StaffUser }>(`/admin/staff/${id}`, payload);
    return res.data.data;
  },
  async deleteStaff(id: number): Promise<void> {
    await apiClient.delete(`/admin/staff/${id}`);
  },

  // Settings
  async getSettings(): Promise<RestaurantSettings> {
    const res = await apiClient.get<{ data: RestaurantSettings }>('/admin/settings');
    return res.data.data;
  },
  async updateSettings(payload: Omit<RestaurantSettings, 'id' | 'updated_at'>): Promise<RestaurantSettings> {
    const res = await apiClient.put<{ data: RestaurantSettings }>('/admin/settings', payload);
    return res.data.data;
  },
};

export interface PlaceOrderItemPayload {
  menu_item_id: number;
  quantity: number;
  notes?: string | null;
}

export interface PlaceOrderResponse {
  duplicate: boolean;
  data: OrderRecord;
}

export const customerApi = {
  async getMenu(qrToken: string): Promise<CustomerMenuResponse> {
    const res = await apiClient.get<CustomerMenuResponse>(`/customer/tables/${qrToken}/menu`);
    return res.data;
  },
  async getSession(qrToken: string): Promise<CustomerSessionResponse> {
    const res = await apiClient.get<CustomerSessionResponse>(`/customer/tables/${qrToken}/session`);
    return res.data;
  },
  async placeOrder(
    qrToken: string,
    payload: {
      idempotency_key: string;
      customer_notes?: string | null;
      items: PlaceOrderItemPayload[];
    }
  ): Promise<PlaceOrderResponse> {
    const res = await apiClient.post<PlaceOrderResponse>(`/customer/tables/${qrToken}/orders`, payload);
    return res.data;
  },
  async getOrder(qrToken: string, orderId: number): Promise<OrderRecord> {
    const res = await apiClient.get<{ data: OrderRecord }>(`/customer/tables/${qrToken}/orders/${orderId}`);
    return res.data.data;
  },
};

export interface KitchenOrdersResponse {
  data: OrderRecord[];
  counts: {
    new: number;
    preparing: number;
    ready: number;
    served: number;
    cancelled: number;
  };
}

export const kitchenApi = {
  async getOrders(params?: { scope?: 'active' | 'today'; status?: string }): Promise<KitchenOrdersResponse> {
    const res = await apiClient.get<KitchenOrdersResponse>('/kitchen/orders', { params });
    return res.data;
  },
  async updateStatus(orderId: number, status: string, cancelReason?: string | null): Promise<OrderRecord> {
    const res = await apiClient.patch<{ data: OrderRecord }>(`/kitchen/orders/${orderId}/status`, {
      status,
      cancel_reason: cancelReason || null,
    });
    return res.data.data;
  },
};


export const operationsApi = {
  async getTableSessions(): Promise<{ data: TableSessionSummary[]; count: number; currency: { symbol_ar: string; symbol_en: string } }> {
    const res = await apiClient.get<{ data: TableSessionSummary[]; count: number; currency: { symbol_ar: string; symbol_en: string } }>('/operations/table-sessions');
    return res.data;
  },
};
