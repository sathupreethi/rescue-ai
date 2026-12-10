import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  addNotification,
  computePriorityFromEmergency,
  computeStockStatus,
  coordinateEmergencyCreated,
  handleRouteSafetyChange,
  pickBestSupplierAndRoute,
  runAutonomousFloodSimulation,
  updateAgent,
} from './server/agents.ts';
import {
  buildSimulatedActionPlan,
  buildSimulatedCommandAnswer,
  runLiveGeminiActionPlan,
  runLiveGeminiCommand,
} from './server/ai.ts';
import {
  getOrCreateUser,
  getRescueStateFromDb,
  resetRescueStateInDb,
  saveRescueStateToDb,
  updateUserRoleInDb,
} from './src/db/rescueStore.ts';
import { signDemoToken } from './src/lib/demoToken.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type {
  DeliveryStatus,
  EmergencyEvent,
  EmergencyStatus,
  RouteSafetyStatus,
  SeverityLevel,
  SupplyCategory,
  SupplyItem,
  UserProfile,
  VehicleStatus,
} from './src/types/rescue.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_SEVERITIES: SeverityLevel[] = ['Low', 'Moderate', 'High', 'Critical'];
const VALID_EMG_STATUSES: EmergencyStatus[] = ['Active', 'Monitoring', 'Contained', 'Resolved'];
const VALID_CATEGORIES: SupplyCategory[] = [
  'Drinking Water',
  'Food Packets',
  'Medicines',
  'Emergency Kits',
  'Blankets',
  'Shelter Tarps',
];
const VALID_ROUTE_STATUSES: RouteSafetyStatus[] = ['Safe', 'Caution', 'Blocked'];
const VALID_DELIVERY_STATUSES: DeliveryStatus[] = ['Pending', 'Assigned', 'In Transit', 'Delivered'];
const VALID_VEHICLE_STATUSES: VehicleStatus[] = [
  'Available',
  'Loading',
  'En Route',
  'Delayed',
  'Delivered',
];
const VALID_ROLES: UserProfile['role'][] = [
  'Operations Lead',
  'Logistics Coordinator',
  'Field Commander',
];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Direct one-click demo coordinator login (syncs user in PostgreSQL)
  app.post('/api/auth/demo', async (req, res) => {
    try {
      const { name, role } = req.body ?? {};
      const cleanName =
        typeof name === 'string' && name.trim().length >= 2
          ? name.trim().slice(0, 60)
          : 'Elena Vance';
      const cleanRole: UserProfile['role'] = VALID_ROLES.includes(role)
        ? role
        : 'Operations Lead';
      const uid = 'demo-coordinator';
      const email = 'demo.coordinator@rescue-ops.local';

      await getOrCreateUser(uid, email, cleanName);
      const user = await updateUserRoleInDb(uid, cleanRole, 'Regional Disaster Command');
      const token = signDemoToken({
        uid,
        email,
        name: user.name,
        role: user.role,
      });

      res.json({ token, user: { ...user, isDemo: true } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start demo session.';
      res.status(500).json({ error: message });
    }
  });

  // Sync & fetch authenticated operator profile from Cloud SQL
  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const profile = await getOrCreateUser(uid, email, name);
      res.json({ user: profile });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load profile.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const { role, department } = req.body ?? {};
      const cleanRole: UserProfile['role'] = VALID_ROLES.includes(role)
        ? role
        : 'Logistics Coordinator';
      const cleanDept =
        typeof department === 'string' && department.trim()
          ? department.trim().slice(0, 80)
          : 'Regional Disaster Response';
      const profile = await updateUserRoleInDb(uid, cleanRole, cleanDept);
      res.json({ user: profile });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update profile.';
      res.status(500).json({ error: message });
    }
  });

  // Operational state retrieval
  app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await getOrCreateUser(uid, email, name);
      const state = await getRescueStateFromDb();
      res.json({
        state,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch platform state.';
      res.status(500).json({ error: message });
    }
  });

  // Emergencies: create, update severity/status, delete
  app.post('/api/emergencies', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const region = typeof body.region === 'string' ? body.region.trim().slice(0, 80) : '';
      const type = body.type;
      const severity: SeverityLevel = VALID_SEVERITIES.includes(body.severity)
        ? body.severity
        : 'High';
      const weatherCondition =
        typeof body.weatherCondition === 'string' && body.weatherCondition.trim()
          ? body.weatherCondition.trim().slice(0, 80)
          : 'Heavy Rain · 55 mm/hr';
      const affectedPopulation = Math.max(
        50,
        Math.min(500000, Number(body.affectedPopulation) || 2500)
      );
      const category: SupplyCategory = VALID_CATEGORIES.includes(body.primarySupplyCategory)
        ? body.primarySupplyCategory
        : 'Drinking Water';
      const quantity = Math.max(50, Math.min(50000, Number(body.primarySupplyQuantity) || 1500));
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 300) : '';

      if (!title || !region) {
        res.status(400).json({ error: 'Emergency title and affected region are required.' });
        return;
      }

      const state = await getRescueStateFromDb();
      const newId = `EMG-${105 + state.emergencies.length}`;
      const latOffset = (Math.random() - 0.5) * 0.05;
      const lngOffset = (Math.random() - 0.5) * 0.07;

      const newEmergency: EmergencyEvent = {
        id: newId,
        title,
        type: [
          'Flood',
          'Severe Rainfall',
          'Landslide',
          'Water Shortage',
          'Infrastructure Disruption',
        ].includes(type)
          ? type
          : 'Flood',
        region,
        lat: Number((45.52 + latOffset).toFixed(4)),
        lng: Number((-122.67 + lngOffset).toFixed(4)),
        severity,
        weatherCondition,
        rainfallMmHr: Number(body.rainfallMmHr) || (severity === 'Critical' ? 88 : 48),
        windKph: Number(body.windKph) || 44,
        affectedPopulation,
        requiredSupplies: [{ category, quantity }],
        status: 'Active',
        reportedAt: new Date().toISOString(),
        notes: notes || `Incident logged by field desk for ${region}.`,
      };

      state.emergencies = [newEmergency, ...state.emergencies];
      coordinateEmergencyCreated(state, newEmergency);
      await saveRescueStateToDb(state);
      res.status(201).json({ state, emergency: newEmergency });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create emergency.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/emergencies/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { severity, status } = req.body ?? {};
      const state = await getRescueStateFromDb();
      const target = state.emergencies.find((e) => e.id === id);
      if (!target) {
        res.status(404).json({ error: 'Emergency record not found.' });
        return;
      }

      if (severity && VALID_SEVERITIES.includes(severity)) {
        target.severity = severity;
        updateAgent(state, 'weather', {
          status: severity === 'Critical' ? 'Alert' : 'Active',
          latestDecision: `Updated ${target.region} (${target.id}) severity to ${severity}.`,
          logMessage: `Severity updated to ${severity} for ${target.title}; re-evaluating relief priorities.`,
          influencedAgent: 'coordinator',
          logSeverity: severity === 'Critical' ? 'critical' : 'warning',
        });
        state.orders = state.orders.map((ord) => {
          if (ord.emergencyId === id && ord.deliveryStatus !== 'Delivered') {
            const nextPrio = computePriorityFromEmergency(
              severity,
              ord.requiredCategory,
              ord.quantity
            );
            return {
              ...ord,
              priority: nextPrio.priority,
              priorityScore: nextPrio.score,
              priorityReason: nextPrio.reason,
            };
          }
          return ord;
        });
        addNotification(
          state,
          severity === 'Critical' ? 'critical' : 'warning',
          `Severity Updated: ${target.region}`,
          `${target.title} moved to ${severity} severity.`,
          'weather'
        );
      }

      if (status && VALID_EMG_STATUSES.includes(status)) {
        target.status = status;
        updateAgent(state, 'coordinator', {
          latestDecision: `Marked ${target.id} (${target.region}) as ${status}.`,
          logMessage: `Incident ${target.id} status changed to ${status}.`,
          logSeverity: status === 'Resolved' ? 'success' : 'info',
        });
      }

      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update emergency.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/emergencies/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const state = await getRescueStateFromDb();
      const before = state.emergencies.length;
      state.emergencies = state.emergencies.filter((e) => e.id !== id);
      if (state.emergencies.length === before) {
        res.status(404).json({ error: 'Emergency record not found.' });
        return;
      }
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete emergency.';
      res.status(500).json({ error: message });
    }
  });

  // Supplies & Inventory
  app.post('/api/supplies', requireAuth, async (req, res) => {
    try {
      const body = req.body ?? {};
      const warehouseId = typeof body.warehouseId === 'string' ? body.warehouseId : '';
      const category: SupplyCategory = VALID_CATEGORIES.includes(body.category)
        ? body.category
        : 'Drinking Water';
      const itemName = typeof body.itemName === 'string' ? body.itemName.trim().slice(0, 100) : '';
      const quantity = Math.max(0, Math.min(200000, Number(body.quantity) || 0));
      const minThreshold = Math.max(50, Math.min(50000, Number(body.minThreshold) || 500));
      const unit =
        typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim().slice(0, 20) : 'units';

      const state = await getRescueStateFromDb();
      const warehouse = state.warehouses.find((w) => w.id === warehouseId);
      if (!warehouse || !itemName) {
        res.status(400).json({ error: 'Valid warehouse and item name are required.' });
        return;
      }

      const stockEval = computeStockStatus(quantity, minThreshold);
      const newSupply: SupplyItem = {
        id: `SUP-${String(state.supplies.length + 1).padStart(2, '0')}`,
        warehouseId: warehouse.id,
        supplierName: warehouse.supplierName,
        warehouseName: warehouse.name,
        category,
        itemName,
        quantity,
        unit,
        minThreshold,
        status: stockEval.status,
        restockRecommendation: stockEval.restockRecommendation,
        updatedAt: new Date().toISOString(),
      };

      state.supplies = [newSupply, ...state.supplies];
      updateAgent(state, 'supply', {
        status: stockEval.status === 'Critical Shortage' ? 'Alert' : 'Active',
        latestDecision: `Logged ${quantity.toLocaleString()} ${unit} of ${itemName} at ${warehouse.name}.`,
        logMessage: `Added inventory item ${itemName} (${stockEval.status}) at ${warehouse.name}.`,
        influencedAgent: 'coordinator',
        logSeverity: stockEval.status === 'Optimal' ? 'success' : 'warning',
      });

      await saveRescueStateToDb(state);
      res.status(201).json({ state, supply: newSupply });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add supply.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/supplies/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { quantity } = req.body ?? {};
      const state = await getRescueStateFromDb();
      const item = state.supplies.find((s) => s.id === id);
      if (!item) {
        res.status(404).json({ error: 'Supply item not found.' });
        return;
      }

      const nextQty = Math.max(0, Math.min(200000, Number(quantity)));
      if (Number.isNaN(nextQty)) {
        res.status(400).json({ error: 'Invalid quantity value.' });
        return;
      }

      const prevStatus = item.status;
      item.quantity = nextQty;
      const stockEval = computeStockStatus(nextQty, item.minThreshold);
      item.status = stockEval.status;
      item.restockRecommendation = stockEval.restockRecommendation;
      item.updatedAt = new Date().toISOString();

      updateAgent(state, 'supply', {
        status: stockEval.status === 'Critical Shortage' ? 'Alert' : 'Active',
        latestDecision: `Updated ${item.itemName} at ${item.warehouseName} to ${nextQty.toLocaleString()} ${item.unit} (${stockEval.status}).`,
        logMessage: `Quantity adjusted for ${item.itemName}: ${nextQty.toLocaleString()} ${item.unit} -> ${stockEval.status}.`,
        influencedAgent: 'coordinator',
        logSeverity:
          stockEval.status === 'Critical Shortage'
            ? 'critical'
            : stockEval.status === 'Low Stock'
              ? 'warning'
              : 'success',
      });

      if (prevStatus !== stockEval.status && stockEval.status !== 'Optimal') {
        addNotification(
          state,
          stockEval.status === 'Critical Shortage' ? 'critical' : 'warning',
          `${stockEval.status}: ${item.category}`,
          `${item.itemName} at ${item.warehouseName} dropped to ${nextQty.toLocaleString()} ${item.unit}.`,
          'supply'
        );
      }

      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update supply.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/supplies/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const state = await getRescueStateFromDb();
      const before = state.supplies.length;
      state.supplies = state.supplies.filter((s) => s.id !== id);
      if (state.supplies.length === before) {
        res.status(404).json({ error: 'Supply item not found.' });
        return;
      }
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete supply.';
      res.status(500).json({ error: message });
    }
  });

  // Relief Orders
  app.post('/api/orders', requireAuth, async (req, res) => {
    try {
      const body = req.body ?? {};
      const emergencyId = typeof body.emergencyId === 'string' ? body.emergencyId : '';
      const category: SupplyCategory = VALID_CATEGORIES.includes(body.requiredCategory)
        ? body.requiredCategory
        : 'Drinking Water';
      const quantity = Math.max(10, Math.min(50000, Number(body.quantity) || 500));

      const state = await getRescueStateFromDb();
      const emergency =
        state.emergencies.find((e) => e.id === emergencyId) ?? state.emergencies[0];
      if (!emergency) {
        res
          .status(400)
          .json({ error: 'At least one active emergency is required to create a relief order.' });
        return;
      }

      const match = pickBestSupplierAndRoute(state, emergency.region, category, quantity);
      const prio = computePriorityFromEmergency(emergency.severity, category, quantity);
      const requestedVehicle =
        typeof body.assignedVehicleId === 'string' && body.assignedVehicleId !== 'Auto'
          ? state.vehicles.find((v) => v.id === body.assignedVehicleId)
          : state.vehicles.find(
              (v) => v.status === 'Available' && v.capacityUnits >= quantity * 0.5
            ) ?? state.vehicles.find((v) => v.status === 'Available');

      const newOrderId = `ORD-${505 + state.orders.length}`;
      const route = match.route;
      const newOrder = {
        id: newOrderId,
        emergencyId: emergency.id,
        requestingLocation: emergency.region,
        lat: emergency.lat,
        lng: emergency.lng,
        requiredCategory: category,
        quantity,
        unit: category === 'Medicines' || category === 'Emergency Kits' ? 'kits' : 'units',
        priority: prio.priority,
        priorityScore: prio.score,
        priorityReason: prio.reason,
        requestTime: new Date().toISOString(),
        assignedSupplier: match.supplierName,
        assignedWarehouseId: match.warehouseId,
        assignedVehicleId: requestedVehicle ? requestedVehicle.id : 'Unassigned',
        assignedRouteId: route?.id ?? 'RTE-A2',
        routeSafetyStatus: route?.safetyStatus ?? 'Safe',
        deliveryStatus: requestedVehicle ? ('Assigned' as const) : ('Pending' as const),
        etaMinutes: route?.estimatedMinutes ?? 24,
      };

      state.orders = [newOrder, ...state.orders];

      if (requestedVehicle) {
        requestedVehicle.status = 'Loading';
        requestedVehicle.assignedDestination = emergency.region;
        requestedVehicle.assignedOrderId = newOrderId;
        requestedVehicle.routeId = route?.id;
        requestedVehicle.loadedUnits = Math.min(requestedVehicle.capacityUnits, quantity);
        requestedVehicle.progressPct = 15;
        requestedVehicle.etaMinutes = route?.estimatedMinutes ?? 24;
      }

      updateAgent(state, 'coordinator', {
        status: 'Completed',
        latestDecision: `Prioritized ${newOrderId} (${prio.priority}) -> ${match.supplierName} & ${requestedVehicle ? requestedVehicle.callsign : 'Pending Vehicle'}.`,
        logMessage: `Created ${newOrderId} for ${emergency.region} (${quantity} ${category}).`,
        logSeverity: prio.priority === 'Critical' ? 'critical' : 'info',
      });

      addNotification(
        state,
        prio.priority === 'Critical' ? 'critical' : 'info',
        `Relief Order ${newOrderId} (${prio.priority})`,
        `${quantity.toLocaleString()} ${category} requested for ${emergency.region}.`,
        'coordinator'
      );

      await saveRescueStateToDb(state);
      res.status(201).json({ state, order: newOrder });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create order.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/orders/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { assignedWarehouseId, assignedVehicleId, assignedRouteId, deliveryStatus } =
        req.body ?? {};
      const state = await getRescueStateFromDb();
      const order = state.orders.find((o) => o.id === id);
      if (!order) {
        res.status(404).json({ error: 'Relief order not found.' });
        return;
      }

      if (assignedWarehouseId) {
        const wh = state.warehouses.find((w) => w.id === assignedWarehouseId);
        if (wh) {
          order.assignedWarehouseId = wh.id;
          order.assignedSupplier = wh.supplierName;
        }
      }

      if (assignedRouteId) {
        const rt = state.routes.find((r) => r.id === assignedRouteId);
        if (rt) {
          order.assignedRouteId = rt.id;
          order.routeSafetyStatus = rt.safetyStatus;
          order.etaMinutes = rt.estimatedMinutes;
        }
      }

      if (assignedVehicleId !== undefined) {
        state.vehicles.forEach((v) => {
          if (v.assignedOrderId === order.id && v.id !== assignedVehicleId) {
            v.status = 'Available';
            v.assignedDestination = 'Unassigned';
            v.assignedOrderId = undefined;
            v.routeId = undefined;
            v.loadedUnits = 0;
            v.progressPct = 0;
            v.etaMinutes = 0;
          }
        });

        if (assignedVehicleId === 'Unassigned') {
          order.assignedVehicleId = 'Unassigned';
          if (order.deliveryStatus === 'Assigned') order.deliveryStatus = 'Pending';
        } else {
          const veh = state.vehicles.find((v) => v.id === assignedVehicleId);
          if (veh) {
            order.assignedVehicleId = veh.id;
            if (order.deliveryStatus === 'Pending') order.deliveryStatus = 'Assigned';
            veh.status = order.deliveryStatus === 'In Transit' ? 'En Route' : 'Loading';
            veh.assignedDestination = order.requestingLocation;
            veh.assignedOrderId = order.id;
            veh.routeId = order.assignedRouteId;
            veh.loadedUnits = Math.min(veh.capacityUnits, order.quantity);
            veh.progressPct = order.deliveryStatus === 'In Transit' ? 50 : 20;
            veh.etaMinutes = order.etaMinutes;

            updateAgent(state, 'vehicle', {
              status: 'Active',
              latestDecision: `Assigned ${veh.callsign} (${veh.id}) to ${order.id} (${order.requestingLocation}).`,
              logMessage: `Vehicle ${veh.id} paired with ${order.id} on route ${order.assignedRouteId}.`,
              influencedAgent: 'coordinator',
              logSeverity: 'success',
            });
          }
        }
      }

      if (deliveryStatus && VALID_DELIVERY_STATUSES.includes(deliveryStatus)) {
        const prevStatus = order.deliveryStatus;
        order.deliveryStatus = deliveryStatus;

        const veh = state.vehicles.find((v) => v.id === order.assignedVehicleId);
        if (deliveryStatus === 'In Transit' && veh) {
          veh.status = 'En Route';
          veh.progressPct = Math.max(veh.progressPct, 55);
        }
        if (deliveryStatus === 'Delivered') {
          order.etaMinutes = 0;
          if (veh) {
            veh.status = 'Delivered';
            veh.progressPct = 100;
            veh.etaMinutes = 0;
            veh.lat = order.lat;
            veh.lng = order.lng;
            veh.currentLocation = order.requestingLocation;
          }
          if (prevStatus !== 'Delivered') {
            const stock = state.supplies.find(
              (s) =>
                s.warehouseId === order.assignedWarehouseId &&
                s.category === order.requiredCategory
            );
            if (stock) {
              stock.quantity = Math.max(0, stock.quantity - order.quantity);
              const stockEval = computeStockStatus(stock.quantity, stock.minThreshold);
              stock.status = stockEval.status;
              stock.restockRecommendation = stockEval.restockRecommendation;
              stock.updatedAt = new Date().toISOString();
            }
            updateAgent(state, 'supply', {
              latestDecision: `Deducted ${order.quantity} ${order.unit} ${order.requiredCategory} after ${order.id} delivery.`,
              logMessage: `Order ${order.id} delivered; updated ${order.assignedSupplier} inventory ledger.`,
              logSeverity: 'success',
            });
            addNotification(
              state,
              'info',
              `Delivery Completed: ${order.id}`,
              `${order.quantity.toLocaleString()} ${order.unit} ${order.requiredCategory} delivered to ${order.requestingLocation}.`,
              'vehicle'
            );
          }
        }
      }

      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update order.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/orders/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const state = await getRescueStateFromDb();
      const target = state.orders.find((o) => o.id === id);
      if (!target) {
        res.status(404).json({ error: 'Relief order not found.' });
        return;
      }
      state.orders = state.orders.filter((o) => o.id !== id);
      state.vehicles.forEach((v) => {
        if (v.assignedOrderId === id) {
          v.status = 'Available';
          v.assignedDestination = 'Unassigned';
          v.assignedOrderId = undefined;
          v.routeId = undefined;
          v.loadedUnits = 0;
          v.progressPct = 0;
          v.etaMinutes = 0;
        }
      });
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete order.';
      res.status(500).json({ error: message });
    }
  });

  // Route status updates
  app.patch('/api/routes/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { safetyStatus, hazardReason } = req.body ?? {};
      if (!VALID_ROUTE_STATUSES.includes(safetyStatus)) {
        res.status(400).json({ error: 'Valid safetyStatus (Safe, Caution, Blocked) is required.' });
        return;
      }
      const state = await getRescueStateFromDb();
      const exists = state.routes.some((r) => r.id === id);
      if (!exists) {
        res.status(404).json({ error: 'Route not found.' });
        return;
      }
      handleRouteSafetyChange(
        state,
        id,
        safetyStatus,
        typeof hazardReason === 'string' ? hazardReason.slice(0, 160) : undefined
      );
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update route status.';
      res.status(500).json({ error: message });
    }
  });

  // Vehicle status / progress updates
  app.patch('/api/vehicles/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, progressPct } = req.body ?? {};
      const state = await getRescueStateFromDb();
      const veh = state.vehicles.find((v) => v.id === id);
      if (!veh) {
        res.status(404).json({ error: 'Vehicle not found.' });
        return;
      }
      if (status && VALID_VEHICLE_STATUSES.includes(status)) {
        veh.status = status;
        if (status === 'Available') {
          veh.assignedDestination = 'Unassigned';
          veh.assignedOrderId = undefined;
          veh.routeId = undefined;
          veh.loadedUnits = 0;
          veh.progressPct = 0;
          veh.etaMinutes = 0;
        } else if (status === 'Delivered') {
          veh.progressPct = 100;
          veh.etaMinutes = 0;
          if (veh.assignedOrderId) {
            const linkedOrder = state.orders.find((o) => o.id === veh.assignedOrderId);
            if (linkedOrder) {
              linkedOrder.deliveryStatus = 'Delivered';
              linkedOrder.etaMinutes = 0;
            }
          }
        }
        addNotification(
          state,
          status === 'Delayed' ? 'warning' : 'info',
          `Vehicle Update: ${veh.callsign}`,
          `${veh.id} status changed to ${status}.`,
          'vehicle'
        );
      }
      if (typeof progressPct === 'number' && !Number.isNaN(progressPct)) {
        veh.progressPct = Math.max(0, Math.min(100, Math.round(progressPct)));
      }
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update vehicle.';
      res.status(500).json({ error: message });
    }
  });

  // Notifications mark read
  app.post('/api/notifications/read-all', requireAuth, async (_req, res) => {
    try {
      const state = await getRescueStateFromDb();
      state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to mark notifications read.';
      res.status(500).json({ error: message });
    }
  });

  // Autonomous Emergency Simulation
  app.post('/api/simulation/run', requireAuth, async (_req, res) => {
    try {
      const state = await getRescueStateFromDb();
      runAutonomousFloodSimulation(state);
      await saveRescueStateToDb(state);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to run simulation.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/simulation/reset', requireAuth, async (_req, res) => {
    try {
      const fresh = await resetRescueStateInDb();
      res.json({ state: fresh });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reset simulation.';
      res.status(500).json({ error: message });
    }
  });

  // AI Command Center endpoints
  app.post('/api/ai/command', requireAuth, async (req, res) => {
    try {
      const { query, useSimulation } = req.body ?? {};
      const cleanQuery = typeof query === 'string' ? query.trim().slice(0, 500) : '';
      if (!cleanQuery) {
        res.status(400).json({ error: 'Please enter a command question.' });
        return;
      }

      const state = await getRescueStateFromDb();
      if (useSimulation === true) {
        const answer = buildSimulatedCommandAnswer(cleanQuery, state);
        res.json({
          ok: true,
          mode: 'rule-based-simulation',
          answer,
        });
        return;
      }

      const liveResult = await runLiveGeminiCommand(cleanQuery, state);
      if (liveResult.ok) {
        res.json({
          ok: true,
          mode: liveResult.mode,
          answer: liveResult.answer,
        });
        return;
      }

      res.status(503).json({
        ok: false,
        mode: 'unavailable',
        error: liveResult.error,
        simulationAvailable: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Command query failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/action-plan', requireAuth, async (req, res) => {
    try {
      const { useSimulation } = req.body ?? {};
      const state = await getRescueStateFromDb();

      if (useSimulation === true) {
        const plan = buildSimulatedActionPlan(state);
        res.json({ ok: true, plan });
        return;
      }

      const livePlan = await runLiveGeminiActionPlan(state);
      if (livePlan.ok) {
        res.json({ ok: true, plan: livePlan.plan });
        return;
      }

      res.status(503).json({
        ok: false,
        mode: 'unavailable',
        error: livePlan.error,
        simulationAvailable: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Action plan generation failed.';
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RESCUE AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RESCUE AI server:', err);
  process.exit(1);
});
