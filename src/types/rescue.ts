export type SeverityLevel = 'Low' | 'Moderate' | 'High' | 'Critical';
export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type EmergencyStatus = 'Active' | 'Monitoring' | 'Contained' | 'Resolved';
export type SupplyCategory =
  | 'Drinking Water'
  | 'Food Packets'
  | 'Medicines'
  | 'Emergency Kits'
  | 'Blankets'
  | 'Shelter Tarps';
export type StockStatus = 'Optimal' | 'Low Stock' | 'Critical Shortage';
export type RouteSafetyStatus = 'Safe' | 'Caution' | 'Blocked';
export type VehicleStatus = 'Available' | 'Loading' | 'En Route' | 'Delayed' | 'Delivered';
export type DeliveryStatus = 'Pending' | 'Assigned' | 'In Transit' | 'Delivered';
export type AgentId = 'weather' | 'supply' | 'route' | 'vehicle' | 'coordinator';
export type AgentRunStatus = 'Active' | 'Processing' | 'Completed' | 'Alert';
export type NotificationLevel = 'critical' | 'warning' | 'info';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'Operations Lead' | 'Logistics Coordinator' | 'Field Commander';
  department: string;
  isDemo?: boolean;
}

export interface EmergencyEvent {
  id: string;
  title: string;
  type: 'Flood' | 'Severe Rainfall' | 'Landslide' | 'Water Shortage' | 'Infrastructure Disruption';
  region: string;
  lat: number;
  lng: number;
  severity: SeverityLevel;
  weatherCondition: string;
  rainfallMmHr: number;
  windKph: number;
  affectedPopulation: number;
  requiredSupplies: Array<{ category: SupplyCategory; quantity: number }>;
  status: EmergencyStatus;
  reportedAt: string;
  notes: string;
}

export interface Warehouse {
  id: string;
  name: string;
  supplierName: string;
  region: string;
  lat: number;
  lng: number;
  contactPhone: string;
  capacityPct: number;
}

export interface SupplyItem {
  id: string;
  warehouseId: string;
  supplierName: string;
  warehouseName: string;
  category: SupplyCategory;
  itemName: string;
  quantity: number;
  unit: string;
  minThreshold: number;
  status: StockStatus;
  restockRecommendation: string;
  updatedAt: string;
}

export interface DeliveryRoute {
  id: string;
  name: string;
  fromWarehouseId: string;
  toRegion: string;
  originName: string;
  destinationName: string;
  waypoints: Array<[number, number]>;
  distanceKm: number;
  estimatedMinutes: number;
  safetyStatus: RouteSafetyStatus;
  hazardReason?: string;
  recommendedAlternateId?: string;
  safetyScore: number;
}

export interface ReliefVehicle {
  id: string;
  callsign: string;
  type: string;
  currentLocation: string;
  lat: number;
  lng: number;
  assignedDestination: string;
  capacityUnits: number;
  loadedUnits: number;
  status: VehicleStatus;
  assignedOrderId?: string;
  routeId?: string;
  progressPct: number;
  etaMinutes: number;
}

export interface ReliefOrder {
  id: string;
  emergencyId: string;
  requestingLocation: string;
  lat: number;
  lng: number;
  requiredCategory: SupplyCategory;
  quantity: number;
  unit: string;
  priority: PriorityLevel;
  priorityScore: number;
  priorityReason: string;
  requestTime: string;
  assignedSupplier: string;
  assignedWarehouseId: string;
  assignedVehicleId: string;
  assignedRouteId: string;
  routeSafetyStatus: RouteSafetyStatus;
  deliveryStatus: DeliveryStatus;
  etaMinutes: number;
}

export interface AgentActivityEntry {
  id: string;
  timestamp: string;
  message: string;
  influencedAgent?: AgentId;
  severity: 'info' | 'warning' | 'critical' | 'success';
}

export interface AgentState {
  id: AgentId;
  name: string;
  shortName: string;
  responsibility: string;
  status: AgentRunStatus;
  currentTask: string;
  latestDecision: string;
  lastUpdated: string;
  feedsInto: AgentId | null;
  history: AgentActivityEntry[];
}

export interface AlertNotification {
  id: string;
  level: NotificationLevel;
  title: string;
  message: string;
  sourceAgent: AgentId;
  timestamp: string;
  read: boolean;
}

export interface SimulationStepEvent {
  step: number;
  agentId: AgentId;
  agentName: string;
  title: string;
  detail: string;
  timestamp: string;
}

export interface RescuePlatformState {
  emergencies: EmergencyEvent[];
  warehouses: Warehouse[];
  supplies: SupplyItem[];
  routes: DeliveryRoute[];
  vehicles: ReliefVehicle[];
  orders: ReliefOrder[];
  agents: AgentState[];
  notifications: AlertNotification[];
  simulationActive: boolean;
  simulationTimeline: SimulationStepEvent[];
  lastSyncedAt: string;
}

export interface ActionPlanReport {
  mode: 'live-gemini' | 'rule-based-simulation';
  generatedAt: string;
  situationSummary: string;
  highestPriorityRegions: Array<{
    region: string;
    severity: string;
    affectedPopulation: number;
    rationale: string;
  }>;
  requiredSupplies: Array<{
    category: string;
    quantityNeeded: number;
    urgency: string;
  }>;
  recommendedSuppliers: Array<{
    supplierName: string;
    warehouseName: string;
    supplyFocus: string;
    readiness: string;
  }>;
  vehicleAssignments: Array<{
    vehicleId: string;
    destination: string;
    cargo: string;
    routeName: string;
  }>;
  safeDeliveryRecommendations: string[];
  expectedTimelines: Array<{
    orderId: string;
    destination: string;
    etaMinutes: number;
    routeStatus: string;
  }>;
}
