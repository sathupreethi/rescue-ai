import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  AgentActivityEntry,
  SimulationStepEvent,
  SupplyCategory,
} from '../types/rescue.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('Logistics Coordinator'),
  department: text('department').notNull().default('Regional Disaster Response'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const emergencies = pgTable('emergencies', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  type: text('type').notNull(),
  region: text('region').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  severity: text('severity').notNull(),
  weatherCondition: text('weather_condition').notNull(),
  rainfallMmHr: integer('rainfall_mm_hr').notNull(),
  windKph: integer('wind_kph').notNull(),
  affectedPopulation: integer('affected_population').notNull(),
  requiredSupplies: jsonb('required_supplies')
    .$type<Array<{ category: SupplyCategory; quantity: number }>>()
    .notNull(),
  status: text('status').notNull(),
  reportedAt: text('reported_at').notNull(),
  notes: text('notes').notNull(),
  createdByUid: text('created_by_uid'),
});

export const warehouses = pgTable('warehouses', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  supplierName: text('supplier_name').notNull(),
  region: text('region').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  contactPhone: text('contact_phone').notNull(),
  capacityPct: integer('capacity_pct').notNull(),
});

export const supplies = pgTable('supplies', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  warehouseId: text('warehouse_id').notNull(),
  supplierName: text('supplier_name').notNull(),
  warehouseName: text('warehouse_name').notNull(),
  category: text('category').notNull(),
  itemName: text('item_name').notNull(),
  quantity: integer('quantity').notNull(),
  unit: text('unit').notNull(),
  minThreshold: integer('min_threshold').notNull(),
  status: text('status').notNull(),
  restockRecommendation: text('restock_recommendation').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const routes = pgTable('routes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  fromWarehouseId: text('from_warehouse_id').notNull(),
  toRegion: text('to_region').notNull(),
  originName: text('origin_name').notNull(),
  destinationName: text('destination_name').notNull(),
  waypoints: jsonb('waypoints').$type<Array<[number, number]>>().notNull(),
  distanceKm: doublePrecision('distance_km').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  safetyStatus: text('safety_status').notNull(),
  hazardReason: text('hazard_reason'),
  recommendedAlternateId: text('recommended_alternate_id'),
  safetyScore: integer('safety_score').notNull(),
});

export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  callsign: text('callsign').notNull(),
  type: text('type').notNull(),
  currentLocation: text('current_location').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  assignedDestination: text('assigned_destination').notNull(),
  capacityUnits: integer('capacity_units').notNull(),
  loadedUnits: integer('loaded_units').notNull(),
  status: text('status').notNull(),
  assignedOrderId: text('assigned_order_id'),
  routeId: text('route_id'),
  progressPct: integer('progress_pct').notNull(),
  etaMinutes: integer('eta_minutes').notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  emergencyId: text('emergency_id').notNull(),
  requestingLocation: text('requesting_location').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  requiredCategory: text('required_category').notNull(),
  quantity: integer('quantity').notNull(),
  unit: text('unit').notNull(),
  priority: text('priority').notNull(),
  priorityScore: integer('priority_score').notNull(),
  priorityReason: text('priority_reason').notNull(),
  requestTime: text('request_time').notNull(),
  assignedSupplier: text('assigned_supplier').notNull(),
  assignedWarehouseId: text('assigned_warehouse_id').notNull(),
  assignedVehicleId: text('assigned_vehicle_id').notNull(),
  assignedRouteId: text('assigned_route_id').notNull(),
  routeSafetyStatus: text('route_safety_status').notNull(),
  deliveryStatus: text('delivery_status').notNull(),
  etaMinutes: integer('eta_minutes').notNull(),
  createdByUid: text('created_by_uid'),
});

export const agentStates = pgTable('agent_states', {
  id: serial('id').primaryKey(),
  agentId: text('agent_id').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  responsibility: text('responsibility').notNull(),
  status: text('status').notNull(),
  currentTask: text('current_task').notNull(),
  latestDecision: text('latest_decision').notNull(),
  lastUpdated: text('last_updated').notNull(),
  feedsInto: text('feeds_into'),
  history: jsonb('history').$type<AgentActivityEntry[]>().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  level: text('level').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  sourceAgent: text('source_agent').notNull(),
  timestamp: text('timestamp').notNull(),
  read: boolean('read').notNull().default(false),
});

export const simulationMeta = pgTable('simulation_meta', {
  id: serial('id').primaryKey(),
  metaKey: text('meta_key').notNull().unique(),
  simulationActive: boolean('simulation_active').notNull().default(false),
  simulationTimeline: jsonb('simulation_timeline').$type<SimulationStepEvent[]>().notNull(),
  lastSyncedAt: text('last_synced_at').notNull(),
});
