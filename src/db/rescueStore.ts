import { eq } from 'drizzle-orm';
import type {
  AgentId,
  AgentRunStatus,
  DeliveryStatus,
  EmergencyEvent,
  EmergencyStatus,
  NotificationLevel,
  PriorityLevel,
  RescuePlatformState,
  RouteSafetyStatus,
  SeverityLevel,
  StockStatus,
  SupplyCategory,
  UserProfile,
  VehicleStatus,
} from '../types/rescue.ts';
import { createInitialRescueState } from '../../server/seedData.ts';
import { db } from './index.ts';
import {
  agentStates,
  emergencies,
  notifications,
  orders,
  routes,
  simulationMeta,
  supplies,
  users,
  vehicles,
  warehouses,
} from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
): Promise<UserProfile> {
  try {
    const cleanName =
      displayName && displayName.trim()
        ? displayName.trim().slice(0, 80)
        : email.split('@')[0] || 'Coordinator';

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        name: cleanName,
        role: 'Logistics Coordinator',
        department: 'Regional Disaster Response',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    const row = result[0];
    return {
      id: row.uid,
      name: row.name,
      email: row.email,
      role: row.role as UserProfile['role'],
      department: row.department,
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize operator profile.', { cause: error });
  }
}

export async function updateUserRoleInDb(
  uid: string,
  role: UserProfile['role'],
  department: string
): Promise<UserProfile> {
  try {
    const result = await db
      .update(users)
      .set({ role, department })
      .where(eq(users.uid, uid))
      .returning();
    const row = result[0];
    if (!row) {
      throw new Error('Operator profile not found.');
    }
    return {
      id: row.uid,
      name: row.name,
      email: row.email,
      role: row.role as UserProfile['role'],
      department: row.department,
    };
  } catch (error) {
    console.error('Database user update failed:', error);
    throw new Error('Failed to update operator profile.', { cause: error });
  }
}

async function seedInitialStateInDb(): Promise<RescuePlatformState> {
  const seed = createInitialRescueState();
  await saveRescueStateToDb(seed);
  return seed;
}

export async function getRescueStateFromDb(): Promise<RescuePlatformState> {
  try {
    const metaRows = await db
      .select()
      .from(simulationMeta)
      .where(eq(simulationMeta.metaKey, 'primary'));

    if (metaRows.length === 0) {
      return await seedInitialStateInDb();
    }

    const [
      emgRows,
      whRows,
      supRows,
      rtRows,
      vehRows,
      ordRows,
      agRows,
      ntfRows,
    ] = await Promise.all([
      db.select().from(emergencies),
      db.select().from(warehouses),
      db.select().from(supplies),
      db.select().from(routes),
      db.select().from(vehicles),
      db.select().from(orders),
      db.select().from(agentStates),
      db.select().from(notifications),
    ]);

    const meta = metaRows[0];

    const agentOrder: AgentId[] = ['weather', 'supply', 'route', 'vehicle', 'coordinator'];
    const sortedAgents = agRows
      .map((a) => ({
        id: a.agentId as AgentId,
        name: a.name,
        shortName: a.shortName,
        responsibility: a.responsibility,
        status: a.status as AgentRunStatus,
        currentTask: a.currentTask,
        latestDecision: a.latestDecision,
        lastUpdated: a.lastUpdated,
        feedsInto: (a.feedsInto as AgentId | null) ?? null,
        history: a.history,
      }))
      .sort((a, b) => agentOrder.indexOf(a.id) - agentOrder.indexOf(b.id));

    return {
      emergencies: emgRows.map((e) => ({
        id: e.code,
        title: e.title,
        type: e.type as EmergencyEvent['type'],
        region: e.region,
        lat: e.lat,
        lng: e.lng,
        severity: e.severity as SeverityLevel,
        weatherCondition: e.weatherCondition,
        rainfallMmHr: e.rainfallMmHr,
        windKph: e.windKph,
        affectedPopulation: e.affectedPopulation,
        requiredSupplies: e.requiredSupplies,
        status: e.status as EmergencyStatus,
        reportedAt: e.reportedAt,
        notes: e.notes,
      })),
      warehouses: whRows.map((w) => ({
        id: w.code,
        name: w.name,
        supplierName: w.supplierName,
        region: w.region,
        lat: w.lat,
        lng: w.lng,
        contactPhone: w.contactPhone,
        capacityPct: w.capacityPct,
      })),
      supplies: supRows.map((s) => ({
        id: s.code,
        warehouseId: s.warehouseId,
        supplierName: s.supplierName,
        warehouseName: s.warehouseName,
        category: s.category as SupplyCategory,
        itemName: s.itemName,
        quantity: s.quantity,
        unit: s.unit,
        minThreshold: s.minThreshold,
        status: s.status as StockStatus,
        restockRecommendation: s.restockRecommendation,
        updatedAt: s.updatedAt,
      })),
      routes: rtRows.map((r) => ({
        id: r.code,
        name: r.name,
        fromWarehouseId: r.fromWarehouseId,
        toRegion: r.toRegion,
        originName: r.originName,
        destinationName: r.destinationName,
        waypoints: r.waypoints,
        distanceKm: r.distanceKm,
        estimatedMinutes: r.estimatedMinutes,
        safetyStatus: r.safetyStatus as RouteSafetyStatus,
        hazardReason: r.hazardReason ?? undefined,
        recommendedAlternateId: r.recommendedAlternateId ?? undefined,
        safetyScore: r.safetyScore,
      })),
      vehicles: vehRows.map((v) => ({
        id: v.code,
        callsign: v.callsign,
        type: v.type,
        currentLocation: v.currentLocation,
        lat: v.lat,
        lng: v.lng,
        assignedDestination: v.assignedDestination,
        capacityUnits: v.capacityUnits,
        loadedUnits: v.loadedUnits,
        status: v.status as VehicleStatus,
        assignedOrderId: v.assignedOrderId ?? undefined,
        routeId: v.routeId ?? undefined,
        progressPct: v.progressPct,
        etaMinutes: v.etaMinutes,
      })),
      orders: ordRows.map((o) => ({
        id: o.code,
        emergencyId: o.emergencyId,
        requestingLocation: o.requestingLocation,
        lat: o.lat,
        lng: o.lng,
        requiredCategory: o.requiredCategory as SupplyCategory,
        quantity: o.quantity,
        unit: o.unit,
        priority: o.priority as PriorityLevel,
        priorityScore: o.priorityScore,
        priorityReason: o.priorityReason,
        requestTime: o.requestTime,
        assignedSupplier: o.assignedSupplier,
        assignedWarehouseId: o.assignedWarehouseId,
        assignedVehicleId: o.assignedVehicleId,
        assignedRouteId: o.assignedRouteId,
        routeSafetyStatus: o.routeSafetyStatus as RouteSafetyStatus,
        deliveryStatus: o.deliveryStatus as DeliveryStatus,
        etaMinutes: o.etaMinutes,
      })),
      agents: sortedAgents,
      notifications: ntfRows.map((n) => ({
        id: n.code,
        level: n.level as NotificationLevel,
        title: n.title,
        message: n.message,
        sourceAgent: n.sourceAgent as AgentId,
        timestamp: n.timestamp,
        read: n.read,
      })),
      simulationActive: meta.simulationActive,
      simulationTimeline: meta.simulationTimeline,
      lastSyncedAt: meta.lastSyncedAt,
    };
  } catch (error) {
    console.error('Database state read failed:', error);
    throw new Error('Failed to load operational state from PostgreSQL.', { cause: error });
  }
}

export async function saveRescueStateToDb(
  nextState: RescuePlatformState
): Promise<RescuePlatformState> {
  nextState.lastSyncedAt = new Date().toISOString();
  try {
    await db.transaction(async (tx) => {
      await tx.delete(emergencies);
      if (nextState.emergencies.length > 0) {
        await tx.insert(emergencies).values(
          nextState.emergencies.map((e) => ({
            code: e.id,
            title: e.title,
            type: e.type,
            region: e.region,
            lat: e.lat,
            lng: e.lng,
            severity: e.severity,
            weatherCondition: e.weatherCondition,
            rainfallMmHr: e.rainfallMmHr,
            windKph: e.windKph,
            affectedPopulation: e.affectedPopulation,
            requiredSupplies: e.requiredSupplies,
            status: e.status,
            reportedAt: e.reportedAt,
            notes: e.notes,
          }))
        );
      }

      await tx.delete(warehouses);
      if (nextState.warehouses.length > 0) {
        await tx.insert(warehouses).values(
          nextState.warehouses.map((w) => ({
            code: w.id,
            name: w.name,
            supplierName: w.supplierName,
            region: w.region,
            lat: w.lat,
            lng: w.lng,
            contactPhone: w.contactPhone,
            capacityPct: w.capacityPct,
          }))
        );
      }

      await tx.delete(supplies);
      if (nextState.supplies.length > 0) {
        await tx.insert(supplies).values(
          nextState.supplies.map((s) => ({
            code: s.id,
            warehouseId: s.warehouseId,
            supplierName: s.supplierName,
            warehouseName: s.warehouseName,
            category: s.category,
            itemName: s.itemName,
            quantity: s.quantity,
            unit: s.unit,
            minThreshold: s.minThreshold,
            status: s.status,
            restockRecommendation: s.restockRecommendation,
            updatedAt: s.updatedAt,
          }))
        );
      }

      await tx.delete(routes);
      if (nextState.routes.length > 0) {
        await tx.insert(routes).values(
          nextState.routes.map((r) => ({
            code: r.id,
            name: r.name,
            fromWarehouseId: r.fromWarehouseId,
            toRegion: r.toRegion,
            originName: r.originName,
            destinationName: r.destinationName,
            waypoints: r.waypoints,
            distanceKm: r.distanceKm,
            estimatedMinutes: r.estimatedMinutes,
            safetyStatus: r.safetyStatus,
            hazardReason: r.hazardReason ?? null,
            recommendedAlternateId: r.recommendedAlternateId ?? null,
            safetyScore: r.safetyScore,
          }))
        );
      }

      await tx.delete(vehicles);
      if (nextState.vehicles.length > 0) {
        await tx.insert(vehicles).values(
          nextState.vehicles.map((v) => ({
            code: v.id,
            callsign: v.callsign,
            type: v.type,
            currentLocation: v.currentLocation,
            lat: v.lat,
            lng: v.lng,
            assignedDestination: v.assignedDestination,
            capacityUnits: v.capacityUnits,
            loadedUnits: v.loadedUnits,
            status: v.status,
            assignedOrderId: v.assignedOrderId ?? null,
            routeId: v.routeId ?? null,
            progressPct: v.progressPct,
            etaMinutes: v.etaMinutes,
          }))
        );
      }

      await tx.delete(orders);
      if (nextState.orders.length > 0) {
        await tx.insert(orders).values(
          nextState.orders.map((o) => ({
            code: o.id,
            emergencyId: o.emergencyId,
            requestingLocation: o.requestingLocation,
            lat: o.lat,
            lng: o.lng,
            requiredCategory: o.requiredCategory,
            quantity: o.quantity,
            unit: o.unit,
            priority: o.priority,
            priorityScore: o.priorityScore,
            priorityReason: o.priorityReason,
            requestTime: o.requestTime,
            assignedSupplier: o.assignedSupplier,
            assignedWarehouseId: o.assignedWarehouseId,
            assignedVehicleId: o.assignedVehicleId,
            assignedRouteId: o.assignedRouteId,
            routeSafetyStatus: o.routeSafetyStatus,
            deliveryStatus: o.deliveryStatus,
            etaMinutes: o.etaMinutes,
          }))
        );
      }

      await tx.delete(agentStates);
      if (nextState.agents.length > 0) {
        await tx.insert(agentStates).values(
          nextState.agents.map((a) => ({
            agentId: a.id,
            name: a.name,
            shortName: a.shortName,
            responsibility: a.responsibility,
            status: a.status,
            currentTask: a.currentTask,
            latestDecision: a.latestDecision,
            lastUpdated: a.lastUpdated,
            feedsInto: a.feedsInto,
            history: a.history,
          }))
        );
      }

      await tx.delete(notifications);
      if (nextState.notifications.length > 0) {
        await tx.insert(notifications).values(
          nextState.notifications.map((n) => ({
            code: n.id,
            level: n.level,
            title: n.title,
            message: n.message,
            sourceAgent: n.sourceAgent,
            timestamp: n.timestamp,
            read: n.read,
          }))
        );
      }

      await tx
        .insert(simulationMeta)
        .values({
          metaKey: 'primary',
          simulationActive: nextState.simulationActive,
          simulationTimeline: nextState.simulationTimeline,
          lastSyncedAt: nextState.lastSyncedAt,
        })
        .onConflictDoUpdate({
          target: simulationMeta.metaKey,
          set: {
            simulationActive: nextState.simulationActive,
            simulationTimeline: nextState.simulationTimeline,
            lastSyncedAt: nextState.lastSyncedAt,
          },
        });
    });

    return nextState;
  } catch (error) {
    console.error('Database state write failed:', error);
    throw new Error('Failed to persist operational state to PostgreSQL.', { cause: error });
  }
}

export async function resetRescueStateInDb(): Promise<RescuePlatformState> {
  const fresh = createInitialRescueState();
  return await saveRescueStateToDb(fresh);
}
