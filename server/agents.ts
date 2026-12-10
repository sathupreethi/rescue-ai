import type {
  AgentId,
  AgentRunStatus,
  DeliveryRoute,
  EmergencyEvent,
  NotificationLevel,
  PriorityLevel,
  ReliefOrder,
  RescuePlatformState,
  RouteSafetyStatus,
  SeverityLevel,
  SupplyCategory,
} from '../src/types/rescue.ts';

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function updateAgent(
  state: RescuePlatformState,
  agentId: AgentId,
  patch: {
    status?: AgentRunStatus;
    currentTask?: string;
    latestDecision?: string;
    logMessage?: string;
    influencedAgent?: AgentId;
    logSeverity?: 'info' | 'warning' | 'critical' | 'success';
  }
): void {
  const ts = nowIso();
  state.agents = state.agents.map((ag) => {
    if (ag.id !== agentId) return ag;
    const nextHistory = patch.logMessage
      ? [
          {
            id: makeId('LOG'),
            timestamp: ts,
            message: patch.logMessage,
            influencedAgent: patch.influencedAgent,
            severity: patch.logSeverity ?? 'info',
          },
          ...ag.history,
        ].slice(0, 20)
      : ag.history;
    return {
      ...ag,
      status: patch.status ?? ag.status,
      currentTask: patch.currentTask ?? ag.currentTask,
      latestDecision: patch.latestDecision ?? ag.latestDecision,
      lastUpdated: ts,
      history: nextHistory,
    };
  });
}

export function addNotification(
  state: RescuePlatformState,
  level: NotificationLevel,
  title: string,
  message: string,
  sourceAgent: AgentId
): void {
  state.notifications = [
    {
      id: makeId('NTF'),
      level,
      title,
      message,
      sourceAgent,
      timestamp: nowIso(),
      read: false,
    },
    ...state.notifications,
  ].slice(0, 30);
}

export function computeStockStatus(quantity: number, minThreshold: number): {
  status: 'Optimal' | 'Low Stock' | 'Critical Shortage';
  restockRecommendation: string;
} {
  if (quantity <= minThreshold * 0.5) {
    return {
      status: 'Critical Shortage',
      restockRecommendation: `Urgent restock required (+${Math.max(minThreshold - quantity, 500)} units immediately).`,
    };
  }
  if (quantity < minThreshold) {
    return {
      status: 'Low Stock',
      restockRecommendation: `Schedule transfer of ${minThreshold - quantity + 300} units from surplus hub.`,
    };
  }
  return {
    status: 'Optimal',
    restockRecommendation: 'Stock levels healthy for regional dispatch.',
  };
}

export function computePriorityFromEmergency(
  severity: SeverityLevel | undefined,
  category: SupplyCategory,
  quantity: number
): { priority: PriorityLevel; score: number; reason: string } {
  let score = 45;
  if (severity === 'Critical') score += 42;
  else if (severity === 'High') score += 28;
  else if (severity === 'Moderate') score += 14;

  if (category === 'Drinking Water' || category === 'Medicines') score += 10;
  if (quantity >= 3000) score += 5;
  score = Math.min(99, score);

  let priority: PriorityLevel = 'Low';
  if (score >= 88) priority = 'Critical';
  else if (score >= 72) priority = 'High';
  else if (score >= 55) priority = 'Medium';

  const reason = `${priority} priority (score ${score}/99) based on ${severity ?? 'Standard'} incident severity and ${category} demand (${quantity.toLocaleString()} units).`;
  return { priority, score, reason };
}

export function pickBestSupplierAndRoute(
  state: RescuePlatformState,
  region: string,
  category: SupplyCategory,
  quantity: number
): {
  warehouseId: string;
  supplierName: string;
  route: DeliveryRoute | undefined;
} {
  // Supply Management Agent finds stocked warehouses first
  const matchingSupplies = state.supplies
    .filter((s) => s.category === category && s.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity);

  const primarySupply = matchingSupplies.find((s) => s.quantity >= quantity) ?? matchingSupplies[0];
  const preferredWhId = primarySupply?.warehouseId ?? state.warehouses[0]?.id ?? 'WH-01';
  const warehouse = state.warehouses.find((w) => w.id === preferredWhId) ?? state.warehouses[0];

  // Route Optimization Agent prioritizes Safe routes over faster Blocked/Caution routes
  const candidateRoutes = state.routes.filter((r) => r.toRegion === region);
  const safeFromPreferred = candidateRoutes.find(
    (r) => r.fromWarehouseId === warehouse.id && r.safetyStatus === 'Safe'
  );
  const anySafe = candidateRoutes.find((r) => r.safetyStatus === 'Safe');
  const anyPassable = candidateRoutes.find((r) => r.safetyStatus !== 'Blocked');
  const chosenRoute = safeFromPreferred ?? anySafe ?? anyPassable ?? state.routes[0];

  const finalWh = chosenRoute
    ? state.warehouses.find((w) => w.id === chosenRoute.fromWarehouseId) ?? warehouse
    : warehouse;

  return {
    warehouseId: finalWh.id,
    supplierName: finalWh.supplierName,
    route: chosenRoute,
  };
}

export function coordinateEmergencyCreated(state: RescuePlatformState, emergency: EmergencyEvent): void {
  // 1. Weather Agent evaluates emergency
  updateAgent(state, 'weather', {
    status: emergency.severity === 'Critical' ? 'Alert' : 'Active',
    currentTask: `Monitoring ${emergency.weatherCondition} in ${emergency.region}`,
    latestDecision: `Classified ${emergency.title} as ${emergency.severity} affecting ${emergency.affectedPopulation.toLocaleString()} residents.`,
    logMessage: `Detected ${emergency.type} (${emergency.severity}) in ${emergency.region}; notified Supply & Route agents.`,
    influencedAgent: 'supply',
    logSeverity: emergency.severity === 'Critical' ? 'critical' : 'warning',
  });

  // 2. Supply Agent checks inventory for top required supply
  const topNeed = emergency.requiredSupplies[0];
  if (topNeed) {
    const match = pickBestSupplierAndRoute(state, emergency.region, topNeed.category, topNeed.quantity);
    updateAgent(state, 'supply', {
      status: 'Active',
      currentTask: `Checking ${topNeed.category} availability for ${emergency.region}`,
      latestDecision: `Recommended ${match.supplierName} (${match.warehouseId}) for ${topNeed.quantity} ${topNeed.category}.`,
      logMessage: `Evaluated stock for ${emergency.id}: matched ${match.supplierName} for ${topNeed.category}.`,
      influencedAgent: 'route',
      logSeverity: 'info',
    });

    // 3. Route Agent checks safety
    const route = match.route;
    updateAgent(state, 'route', {
      status: route?.safetyStatus === 'Blocked' ? 'Alert' : 'Active',
      currentTask: `Auditing approach corridors to ${emergency.region}`,
      latestDecision: route
        ? `Selected ${route.name} (${route.safetyStatus}, ${route.distanceKm} km, ${route.estimatedMinutes} min ETA).`
        : `No clear corridor mapped yet; holding for reconnaissance.`,
      logMessage: route
        ? `Route check for ${emergency.region}: assigned ${route.name} [${route.safetyStatus}].`
        : `Route check pending for ${emergency.region}.`,
      influencedAgent: 'vehicle',
      logSeverity: route?.safetyStatus === 'Safe' ? 'success' : 'warning',
    });

    // 4. Vehicle Agent & 5. Coordinator Agent auto-create a prioritized relief order if Available vehicle exists
    const availableVehicle = state.vehicles
      .filter((v) => v.status === 'Available' && v.capacityUnits >= topNeed.quantity * 0.5)
      .sort((a, b) => b.capacityUnits - a.capacityUnits)[0];

    const prio = computePriorityFromEmergency(emergency.severity, topNeed.category, topNeed.quantity);
    const newOrderId = `ORD-${505 + state.orders.length}`;
    const order: ReliefOrder = {
      id: newOrderId,
      emergencyId: emergency.id,
      requestingLocation: emergency.region,
      lat: emergency.lat,
      lng: emergency.lng,
      requiredCategory: topNeed.category,
      quantity: topNeed.quantity,
      unit: topNeed.category === 'Medicines' || topNeed.category === 'Emergency Kits' ? 'kits' : 'units',
      priority: prio.priority,
      priorityScore: prio.score,
      priorityReason: prio.reason,
      requestTime: nowIso(),
      assignedSupplier: match.supplierName,
      assignedWarehouseId: match.warehouseId,
      assignedVehicleId: availableVehicle ? availableVehicle.id : 'Unassigned',
      assignedRouteId: route?.id ?? 'RTE-A2',
      routeSafetyStatus: route?.safetyStatus ?? 'Safe',
      deliveryStatus: availableVehicle ? 'Assigned' : 'Pending',
      etaMinutes: route?.estimatedMinutes ?? 25,
    };
    state.orders = [order, ...state.orders];

    if (availableVehicle) {
      state.vehicles = state.vehicles.map((v) =>
        v.id === availableVehicle.id
          ? {
              ...v,
              status: 'Loading',
              assignedDestination: emergency.region,
              assignedOrderId: newOrderId,
              routeId: route?.id,
              loadedUnits: Math.min(v.capacityUnits, topNeed.quantity),
              progressPct: 12,
              etaMinutes: route?.estimatedMinutes ?? 25,
            }
          : v
      );
      updateAgent(state, 'vehicle', {
        status: 'Processing',
        currentTask: `Dispatching ${availableVehicle.callsign} to ${emergency.region}`,
        latestDecision: `Assigned ${availableVehicle.id} (${availableVehicle.callsign}) to ${newOrderId}.`,
        logMessage: `Matched ${availableVehicle.id} (cap ${availableVehicle.capacityUnits}) to ${newOrderId}.`,
        influencedAgent: 'coordinator',
        logSeverity: 'success',
      });
    } else {
      updateAgent(state, 'vehicle', {
        status: 'Alert',
        currentTask: `All heavy vehicles occupied; queuing ${newOrderId}`,
        latestDecision: `No immediate idle unit matching capacity; queued ${newOrderId} for next return.`,
        logMessage: `Capacity shortage: ${newOrderId} placed in high-priority dispatch queue.`,
        influencedAgent: 'coordinator',
        logSeverity: 'warning',
      });
    }

    updateAgent(state, 'coordinator', {
      status: 'Completed',
      currentTask: `Coordinated response plan for ${emergency.id}`,
      latestDecision: `Issued ${prio.priority} order ${newOrderId} via ${match.supplierName} (${availableVehicle ? availableVehicle.callsign : 'Pending Vehicle'}).`,
      logMessage: `Synthesized Weather + Supply + Route + Vehicle inputs -> prioritized ${newOrderId} (${prio.priority}).`,
      logSeverity: emergency.severity === 'Critical' ? 'critical' : 'success',
    });
  }

  addNotification(
    state,
    emergency.severity === 'Critical' ? 'critical' : 'warning',
    `New ${emergency.severity} Emergency: ${emergency.region}`,
    `${emergency.title}. Coordinator Agent generated prioritized relief dispatch.`,
    'weather'
  );
}

export function handleRouteSafetyChange(
  state: RescuePlatformState,
  routeId: string,
  safetyStatus: RouteSafetyStatus,
  hazardReason?: string
): void {
  const targetRoute = state.routes.find((r) => r.id === routeId);
  if (!targetRoute) return;

  targetRoute.safetyStatus = safetyStatus;
  if (hazardReason !== undefined) {
    targetRoute.hazardReason = hazardReason;
  }
  targetRoute.safetyScore =
    safetyStatus === 'Safe' ? 92 : safetyStatus === 'Caution' ? 68 : 15;

  if (safetyStatus === 'Blocked' || safetyStatus === 'Caution') {
    const safeAlt = state.routes.find(
      (r) =>
        r.id !== routeId &&
        r.toRegion === targetRoute.toRegion &&
        r.safetyStatus === 'Safe'
    );

    if (safeAlt) {
      targetRoute.recommendedAlternateId = safeAlt.id;
      // Reroute any active orders & vehicles on the unsafe route
      let reroutedCount = 0;
      state.orders = state.orders.map((ord) => {
        if (ord.assignedRouteId === routeId && ord.deliveryStatus !== 'Delivered') {
          reroutedCount += 1;
          return {
            ...ord,
            assignedRouteId: safeAlt.id,
            routeSafetyStatus: safeAlt.safetyStatus,
            etaMinutes: safeAlt.estimatedMinutes,
            priorityReason: `${ord.priorityReason} Rerouted onto ${safeAlt.name} for safety.`,
          };
        }
        return ord;
      });
      state.vehicles = state.vehicles.map((veh) => {
        if (veh.routeId === routeId && veh.status !== 'Delivered') {
          return {
            ...veh,
            routeId: safeAlt.id,
            etaMinutes: safeAlt.estimatedMinutes,
          };
        }
        return veh;
      });

      updateAgent(state, 'route', {
        status: 'Alert',
        currentTask: `Rerouting traffic off ${targetRoute.name}`,
        latestDecision: `Flagged ${targetRoute.name} as ${safetyStatus}; switched ${reroutedCount} active order(s) to ${safeAlt.name} (${safeAlt.safetyScore}% safety).`,
        logMessage: `${targetRoute.name} marked ${safetyStatus}. Recommended safe bypass ${safeAlt.name} (+${Math.max(0, safeAlt.estimatedMinutes - targetRoute.estimatedMinutes)} min).`,
        influencedAgent: 'coordinator',
        logSeverity: safetyStatus === 'Blocked' ? 'critical' : 'warning',
      });

      updateAgent(state, 'coordinator', {
        status: 'Active',
        currentTask: `Confirming safe bypass corridor ${safeAlt.id}`,
        latestDecision: `Approved reroute from ${targetRoute.id} to ${safeAlt.id} prioritizing convoy safety.`,
        logMessage: `Received hazard alert from Route Agent; updated ${reroutedCount} relief dispatch(es) to ${safeAlt.name}.`,
        logSeverity: 'warning',
      });

      addNotification(
        state,
        safetyStatus === 'Blocked' ? 'critical' : 'warning',
        `Route ${safetyStatus}: ${targetRoute.name}`,
        `Route Agent rerouted convoys onto safe alternative ${safeAlt.name} (ETA ${safeAlt.estimatedMinutes} min).`,
        'route'
      );
    } else {
      state.orders = state.orders.map((ord) =>
        ord.assignedRouteId === routeId && ord.deliveryStatus !== 'Delivered'
          ? { ...ord, routeSafetyStatus: safetyStatus }
          : ord
      );
      updateAgent(state, 'route', {
        status: 'Alert',
        currentTask: `Seeking alternate corridor for ${targetRoute.toRegion}`,
        latestDecision: `${targetRoute.name} marked ${safetyStatus}; no alternate Safe corridor available yet.`,
        logMessage: `${targetRoute.name} marked ${safetyStatus}; notified Emergency Coordinator for air/amphibious support.`,
        influencedAgent: 'coordinator',
        logSeverity: 'critical',
      });
      addNotification(
        state,
        'critical',
        `Unsafe Route Alert: ${targetRoute.name}`,
        `Route marked ${safetyStatus} with no primary bypass. Amphibious or air dispatch advised.`,
        'route'
      );
    }
  } else {
    state.orders = state.orders.map((ord) =>
      ord.assignedRouteId === routeId && ord.deliveryStatus !== 'Delivered'
        ? { ...ord, routeSafetyStatus: 'Safe' }
        : ord
    );
    updateAgent(state, 'route', {
      status: 'Active',
      latestDecision: `Cleared ${targetRoute.name} as Safe for normal convoy operations.`,
      logMessage: `${targetRoute.name} reopened and verified Safe.`,
      influencedAgent: 'vehicle',
      logSeverity: 'success',
    });
  }
}

export function runAutonomousFloodSimulation(state: RescuePlatformState): RescuePlatformState {
  const ts = nowIso();
  const simEmergencyId = 'EMG-SIM-901';

  // Remove any previous sim run artifacts first to remain idempotent
  state.emergencies = state.emergencies.filter((e) => e.id !== simEmergencyId);
  state.orders = state.orders.filter((o) => o.id !== 'ORD-SIM-901');

  // Step 1 & 2: Weather Intelligence Agent detects severe flood surge
  const simEmergency: EmergencyEvent = {
    id: simEmergencyId,
    title: 'Cascade Valley Basin Severe Monsoon Flood',
    type: 'Flood',
    region: 'Cascade Valley Sector',
    lat: 45.5092,
    lng: -122.6254,
    severity: 'Critical',
    weatherCondition: 'Extreme Cloudburst · 112 mm/hr',
    rainfallMmHr: 112,
    windKph: 74,
    affectedPopulation: 18400,
    requiredSupplies: [
      { category: 'Drinking Water', quantity: 3200 },
      { category: 'Emergency Kits', quantity: 900 },
      { category: 'Medicines', quantity: 450 },
    ],
    status: 'Active',
    reportedAt: ts,
    notes: 'Autonomous simulation trigger: levee breach risk along Cascade Creek affecting 18,400 residents.',
  };
  state.emergencies = [simEmergency, ...state.emergencies];

  updateAgent(state, 'weather', {
    status: 'Alert',
    currentTask: 'Tracking 112 mm/hr extreme cloudburst in Cascade Valley Sector',
    latestDecision: 'Issued Critical Flood Alert for Cascade Valley (18,400 residents at risk).',
    logMessage: 'SIMULATION: Flood surge 112 mm/hr detected in Cascade Valley; handed off to Supply Agent.',
    influencedAgent: 'supply',
    logSeverity: 'critical',
  });

  // Step 3: Supply Management Agent checks stock & detects shortage
  state.supplies = state.supplies.map((s) =>
    s.id === 'SUP-07'
      ? {
          ...s,
          quantity: 420,
          status: 'Critical Shortage',
          restockRecommendation: 'SIMULATION: Depleted by Southside surge; sourcing from Metro Central (WH-01).',
          updatedAt: ts,
        }
      : s
  );

  updateAgent(state, 'supply', {
    status: 'Processing',
    currentTask: 'Resolving Drinking Water deficit & allocating 3,200 units for Cascade Valley',
    latestDecision: 'Identified Southport shortage; allocated 3,200 units from Metro Central Depot (WH-01).',
    logMessage: 'SIMULATION: Locked 3,200 potable water units at WH-01 Cascade Civic Logistics.',
    influencedAgent: 'route',
    logSeverity: 'warning',
  });

  // Step 4: Route Optimization Agent detects unsafe primary bridge and picks elevated safe route
  const simBlockedRoute: DeliveryRoute = {
    id: 'RTE-SIM-1',
    name: 'Cascade Creek Lowland Road',
    fromWarehouseId: 'WH-01',
    toRegion: 'Cascade Valley Sector',
    originName: 'Metro Central Relief Depot',
    destinationName: 'Cascade Valley Shelter',
    waypoints: [
      [45.5182, -122.6412],
      [45.5135, -122.6331],
      [45.5092, -122.6254],
    ],
    distanceKm: 3.1,
    estimatedMinutes: 11,
    safetyStatus: 'Blocked',
    hazardReason: 'Cascade Creek overtopped roadway (1.5m water depth).',
    recommendedAlternateId: 'RTE-SIM-2',
    safetyScore: 10,
  };
  const simSafeRoute: DeliveryRoute = {
    id: 'RTE-SIM-2',
    name: 'East Crest High-Ground Corridor',
    fromWarehouseId: 'WH-01',
    toRegion: 'Cascade Valley Sector',
    originName: 'Metro Central Relief Depot',
    destinationName: 'Cascade Valley Shelter',
    waypoints: [
      [45.5182, -122.6412],
      [45.5275, -122.6311],
      [45.5218, -122.6165],
      [45.5092, -122.6254],
    ],
    distanceKm: 6.8,
    estimatedMinutes: 18,
    safetyStatus: 'Safe',
    safetyScore: 96,
  };

  state.routes = [
    simSafeRoute,
    simBlockedRoute,
    ...state.routes.filter((r) => r.id !== 'RTE-SIM-1' && r.id !== 'RTE-SIM-2'),
  ];

  updateAgent(state, 'route', {
    status: 'Active',
    currentTask: 'Bypassing flooded Cascade Creek Lowland Road',
    latestDecision: 'Blocked RTE-SIM-1; selected East Crest High-Ground Corridor (96% safety, 18m ETA).',
    logMessage: 'SIMULATION: Rejected unsafe shortcut RTE-SIM-1; enforced safe bypass RTE-SIM-2.',
    influencedAgent: 'vehicle',
    logSeverity: 'warning',
  });

  // Step 5: Vehicle Coordination Agent assigns Amphib-05 (or Atlas-04)
  const chosenVehicle =
    state.vehicles.find((v) => v.id === 'VEH-05') ??
    state.vehicles.find((v) => v.status === 'Available') ??
    state.vehicles[0];

  state.vehicles = state.vehicles.map((v) =>
    v.id === chosenVehicle.id
      ? {
          ...v,
          status: 'En Route',
          assignedDestination: 'Cascade Valley Sector',
          assignedOrderId: 'ORD-SIM-901',
          routeId: 'RTE-SIM-2',
          loadedUnits: 3200,
          lat: 45.5262,
          lng: -122.6288,
          currentLocation: 'East Crest High-Ground Corridor',
          progressPct: 35,
          etaMinutes: 12,
        }
      : v
  );

  updateAgent(state, 'vehicle', {
    status: 'Active',
    currentTask: `Tracking ${chosenVehicle.callsign} en route to Cascade Valley Sector`,
    latestDecision: `Dispatched ${chosenVehicle.id} (${chosenVehicle.callsign}) carrying 3,200 water units.`,
    logMessage: `SIMULATION: Assigned ${chosenVehicle.id} via RTE-SIM-2; ETA 12 minutes.`,
    influencedAgent: 'coordinator',
    logSeverity: 'success',
  });

  // Step 6: Emergency Coordination Agent creates prioritized order and response plan
  const simOrder: ReliefOrder = {
    id: 'ORD-SIM-901',
    emergencyId: simEmergencyId,
    requestingLocation: 'Cascade Valley Sector',
    lat: 45.5092,
    lng: -122.6254,
    requiredCategory: 'Drinking Water',
    quantity: 3200,
    unit: 'units',
    priority: 'Critical',
    priorityScore: 99,
    priorityReason:
      'Autonomous Simulation: 112 mm/hr flood affecting 18,400 residents; dispatched via East Crest Safe Corridor.',
    requestTime: ts,
    assignedSupplier: 'Cascade Civic Logistics',
    assignedWarehouseId: 'WH-01',
    assignedVehicleId: chosenVehicle.id,
    assignedRouteId: 'RTE-SIM-2',
    routeSafetyStatus: 'Safe',
    deliveryStatus: 'In Transit',
    etaMinutes: 12,
  };
  state.orders = [simOrder, ...state.orders];

  updateAgent(state, 'coordinator', {
    status: 'Completed',
    currentTask: 'Autonomous multi-agent flood response synchronized',
    latestDecision:
      'Elevated ORD-SIM-901 to Priority #1 (99/99); Metro Central -> Amphib-05 -> East Crest Safe Corridor active.',
    logMessage:
      'SIMULATION: Synchronized all 5 agents; relief convoy active with 12m ETA.',
    logSeverity: 'success',
  });

  addNotification(
    state,
    'critical',
    'Simulation Active: Cascade Valley Flood Response',
    'All 5 AI agents coordinated emergency water dispatch via East Crest High-Ground Corridor.',
    'coordinator'
  );

  state.simulationActive = true;
  state.simulationTimeline = [
    {
      step: 1,
      agentId: 'weather',
      agentName: 'Weather Intelligence Agent',
      title: 'Flash Flood Alert Detected',
      detail: '112 mm/hr monsoon cloudburst detected over Cascade Valley Sector (18,400 residents affected).',
      timestamp: ts,
    },
    {
      step: 2,
      agentId: 'weather',
      agentName: 'Weather Intelligence Agent',
      title: 'High-Risk Zone Classification',
      detail: 'Escalated Cascade Valley to Critical severity and flagged Cascade Creek flood plain.',
      timestamp: ts,
    },
    {
      step: 3,
      agentId: 'supply',
      agentName: 'Supply Management Agent',
      title: 'Inventory Scan & Shortage Check',
      detail: 'Detected Southport water depletion; locked 3,200 potable water units at Metro Central (WH-01).',
      timestamp: ts,
    },
    {
      step: 4,
      agentId: 'route',
      agentName: 'Route Optimization Agent',
      title: 'Unsafe Route Rejection & Safe Bypass',
      detail: 'Marked Cascade Creek Lowland Road Blocked (1.5m water); selected East Crest Corridor (96% safe).',
      timestamp: ts,
    },
    {
      step: 5,
      agentId: 'vehicle',
      agentName: 'Vehicle Coordination Agent',
      title: 'Amphibious Convoy Dispatched',
      detail: `Matched ${chosenVehicle.callsign} (${chosenVehicle.id}) with capacity ${chosenVehicle.capacityUnits}; ETA 12 min.`,
      timestamp: ts,
    },
    {
      step: 6,
      agentId: 'coordinator',
      agentName: 'Emergency Coordination Agent',
      title: 'Order Prioritization & Execution',
      detail: 'Ranked ORD-SIM-901 as Critical (Score 99) and synchronized live delivery tracking.',
      timestamp: ts,
    },
  ];

  return state;
}
