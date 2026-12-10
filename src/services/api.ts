import type {
  ActionPlanReport,
  DeliveryStatus,
  EmergencyStatus,
  RescuePlatformState,
  RouteSafetyStatus,
  SeverityLevel,
  SupplyCategory,
  UserProfile,
  VehicleStatus,
} from '../types/rescue';
import { authFetch, setDemoToken } from '../lib/firebase';

const LOCAL_CACHE_KEY = 'rescue_ai_last_snapshot_v1';

export function cacheOperationalSnapshot(state: RescuePlatformState): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function readCachedSnapshot(): RescuePlatformState | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    return raw ? (JSON.parse(raw) as RescuePlatformState) : null;
  } catch {
    return null;
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await authFetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      payload?: unknown;
    };
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export const api = {
  async demoLogin(
    name?: string,
    role?: UserProfile['role']
  ): Promise<{ token: string; user: UserProfile }> {
    const res = await fetch('/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, role }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to launch demo login.');
    }
    setDemoToken(data.token);
    return data as { token: string; user: UserProfile };
  },

  async fetchProfile(): Promise<{ user: UserProfile }> {
    return apiRequest<{ user: UserProfile }>('/api/auth/me');
  },

  async updateProfile(
    role: UserProfile['role'],
    department: string
  ): Promise<{ user: UserProfile }> {
    return apiRequest<{ user: UserProfile }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ role, department }),
    });
  },

  async fetchState(): Promise<{ state: RescuePlatformState; geminiConfigured: boolean }> {
    const res = await apiRequest<{ state: RescuePlatformState; geminiConfigured: boolean }>(
      '/api/state'
    );
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async createEmergency(payload: {
    title: string;
    type: string;
    region: string;
    severity: SeverityLevel;
    weatherCondition: string;
    affectedPopulation: number;
    primarySupplyCategory: SupplyCategory;
    primarySupplyQuantity: number;
    notes: string;
  }): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/emergencies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async updateEmergency(
    id: string,
    patch: { severity?: SeverityLevel; status?: EmergencyStatus }
  ): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/emergencies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async deleteEmergency(id: string): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/emergencies/${id}`, {
      method: 'DELETE',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async addSupply(payload: {
    warehouseId: string;
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
    minThreshold: number;
  }): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/supplies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async updateSupplyQuantity(id: string, quantity: number): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/supplies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async deleteSupply(id: string): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/supplies/${id}`, {
      method: 'DELETE',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async createOrder(payload: {
    emergencyId: string;
    requiredCategory: SupplyCategory;
    quantity: number;
    assignedVehicleId?: string;
  }): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async updateOrder(
    id: string,
    patch: {
      assignedWarehouseId?: string;
      assignedVehicleId?: string;
      assignedRouteId?: string;
      deliveryStatus?: DeliveryStatus;
    }
  ): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async deleteOrder(id: string): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/orders/${id}`, {
      method: 'DELETE',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async updateRouteStatus(
    id: string,
    safetyStatus: RouteSafetyStatus,
    hazardReason?: string
  ): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/routes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ safetyStatus, hazardReason }),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async updateVehicle(
    id: string,
    patch: { status?: VehicleStatus; progressPct?: number }
  ): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>(`/api/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async markAllNotificationsRead(): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/notifications/read-all', {
      method: 'POST',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async runSimulation(): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/simulation/run', {
      method: 'POST',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async resetSimulation(): Promise<{ state: RescuePlatformState }> {
    const res = await apiRequest<{ state: RescuePlatformState }>('/api/simulation/reset', {
      method: 'POST',
    });
    cacheOperationalSnapshot(res.state);
    return res;
  },

  async askCommandCenter(
    query: string,
    useSimulation = false
  ): Promise<{ ok: boolean; mode: 'live-gemini' | 'rule-based-simulation'; answer: string }> {
    return apiRequest('/api/ai/command', {
      method: 'POST',
      body: JSON.stringify({ query, useSimulation }),
    });
  },

  async generateActionPlan(
    useSimulation = false
  ): Promise<{ ok: boolean; plan: ActionPlanReport }> {
    return apiRequest('/api/ai/action-plan', {
      method: 'POST',
      body: JSON.stringify({ useSimulation }),
    });
  },
};
