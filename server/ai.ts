import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ActionPlanReport, RescuePlatformState } from '../src/types/rescue.ts';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function summarizeStateForPrompt(state: RescuePlatformState): string {
  const activeEmergencies = state.emergencies.map((e) => ({
    id: e.id,
    title: e.title,
    region: e.region,
    severity: e.severity,
    weather: e.weatherCondition,
    affectedPopulation: e.affectedPopulation,
    requiredSupplies: e.requiredSupplies,
    status: e.status,
  }));
  const shortages = state.supplies.filter((s) => s.status !== 'Optimal');
  const routes = state.routes.map((r) => ({
    id: r.id,
    name: r.name,
    toRegion: r.toRegion,
    safetyStatus: r.safetyStatus,
    distanceKm: r.distanceKm,
    etaMin: r.estimatedMinutes,
    hazard: r.hazardReason,
  }));
  const vehicles = state.vehicles.map((v) => ({
    id: v.id,
    callsign: v.callsign,
    type: v.type,
    status: v.status,
    capacity: v.capacityUnits,
    destination: v.assignedDestination,
    etaMin: v.etaMinutes,
  }));
  const orders = state.orders.map((o) => ({
    id: o.id,
    location: o.requestingLocation,
    category: o.requiredCategory,
    quantity: o.quantity,
    priority: o.priority,
    supplier: o.assignedSupplier,
    vehicle: o.assignedVehicleId,
    routeSafety: o.routeSafetyStatus,
    status: o.deliveryStatus,
    etaMin: o.etaMinutes,
  }));

  return JSON.stringify({
    emergencies: activeEmergencies,
    lowOrShortageSupplies: shortages,
    allSuppliesCount: state.supplies.length,
    warehouses: state.warehouses.map((w) => ({ id: w.id, name: w.name, supplier: w.supplierName, region: w.region })),
    routes,
    vehicles,
    orders,
  });
}

export function buildSimulatedCommandAnswer(query: string, state: RescuePlatformState): string {
  const q = query.toLowerCase();

  const criticalEmergencies = state.emergencies
    .filter((e) => e.status !== 'Resolved')
    .sort((a, b) => {
      const rank = { Critical: 4, High: 3, Moderate: 2, Low: 1 };
      return rank[b.severity] - rank[a.severity] || b.affectedPopulation - a.affectedPopulation;
    });

  const shortages = state.supplies.filter((s) => s.status !== 'Optimal');
  const availableVehicles = state.vehicles.filter((v) => v.status === 'Available');
  const unsafeRoutes = state.routes.filter((r) => r.safetyStatus !== 'Safe');
  const pendingOrders = state.orders.filter((o) => o.deliveryStatus !== 'Delivered');

  if (q.includes('urgent') || q.includes('most') || q.includes('region') || q.includes('priority')) {
    const top = criticalEmergencies.slice(0, 3);
    return [
      `[Rule-Based Simulation] Highest-urgency regions based on severity and affected population:`,
      ...top.map(
        (e, idx) =>
          `${idx + 1}. ${e.region} (${e.severity} — ${e.type}): ${e.affectedPopulation.toLocaleString()} residents affected. Weather: ${e.weatherCondition}. Needs ${e.requiredSupplies.map((r) => `${r.quantity} ${r.category}`).join(', ')}.`
      ),
      `Coordinator Agent recommends dispatching pending units to Critical orders (${pendingOrders.filter((o) => o.priority === 'Critical').map((o) => o.id).join(', ') || 'none pending'}) first.`,
    ].join('\n');
  }

  if (q.includes('water') || q.includes('low') || q.includes('shortage') || q.includes('supply')) {
    if (shortages.length === 0) {
      return `[Rule-Based Simulation] All ${state.supplies.length} regional inventory lines are currently at Optimal stock levels.`;
    }
    return [
      `[Rule-Based Simulation] Supply Management Agent identified ${shortages.length} low or critical stock line(s):`,
      ...shortages.map(
        (s) =>
          `- ${s.category} at ${s.warehouseName} (${s.supplierName}): ${s.quantity.toLocaleString()} ${s.unit} remaining (threshold ${s.minThreshold.toLocaleString()}) -> ${s.status}. Action: ${s.restockRecommendation}`
      ),
    ].join('\n');
  }

  if (q.includes('vehicle') || q.includes('truck') || q.includes('available') || q.includes('fleet')) {
    return [
      `[Rule-Based Simulation] Fleet status (${availableVehicles.length} available out of ${state.vehicles.length}):`,
      ...state.vehicles.map(
        (v) =>
          `- ${v.id} (${v.callsign}, ${v.type}): ${v.status} at ${v.currentLocation} | Cap: ${v.capacityUnits.toLocaleString()} units${v.assignedOrderId ? ` | Order: ${v.assignedOrderId} (${v.etaMinutes}m ETA)` : ''}`
      ),
    ].join('\n');
  }

  if (q.includes('route') || q.includes('unsafe') || q.includes('blocked') || q.includes('road')) {
    return [
      `[Rule-Based Simulation] Route Optimization Agent flagged ${unsafeRoutes.length} unsafe/caution corridor(s):`,
      ...unsafeRoutes.map(
        (r) =>
          `- ${r.name} (${r.id}) to ${r.toRegion}: ${r.safetyStatus}${r.hazardReason ? ` — ${r.hazardReason}` : ''}${r.recommendedAlternateId ? ` | Safe bypass: ${r.recommendedAlternateId}` : ''}`
      ),
    ].join('\n');
  }

  return [
    `[Rule-Based Simulation] Operational Snapshot across 5 AI Agents:`,
    `- Active Incidents: ${criticalEmergencies.length} (${criticalEmergencies.filter((e) => e.severity === 'Critical').length} Critical). Top hotspot: ${criticalEmergencies[0]?.region ?? 'None'}.`,
    `- Inventory Alerts: ${shortages.length} low/critical supply items requiring regional rebalancing.`,
    `- Route Safety: ${unsafeRoutes.length} blocked/caution routes; ${state.routes.filter((r) => r.safetyStatus === 'Safe').length} verified safe corridors.`,
    `- Fleet & Orders: ${availableVehicles.length} idle vehicle(s) ready; ${pendingOrders.length} active relief orders in pipeline.`,
    `Recommendation: Allocate ${availableVehicles[0]?.callsign ?? 'next returning vehicle'} to ${pendingOrders.find((o) => o.assignedVehicleId === 'Unassigned')?.id ?? 'highest-priority unassigned order'} via a Safe corridor.`,
  ].join('\n');
}

export function buildSimulatedActionPlan(state: RescuePlatformState): ActionPlanReport {
  const sortedEmergencies = [...state.emergencies]
    .filter((e) => e.status !== 'Resolved')
    .sort((a, b) => b.affectedPopulation - a.affectedPopulation);

  const topEmergencies = sortedEmergencies.slice(0, 3);
  const aggregatedNeeds = new Map<string, number>();
  for (const em of topEmergencies) {
    for (const req of em.requiredSupplies) {
      aggregatedNeeds.set(req.category, (aggregatedNeeds.get(req.category) ?? 0) + req.quantity);
    }
  }

  const safeRoutes = state.routes.filter((r) => r.safetyStatus === 'Safe');
  const blockedRoutes = state.routes.filter((r) => r.safetyStatus === 'Blocked');

  return {
    mode: 'rule-based-simulation',
    generatedAt: new Date().toISOString(),
    situationSummary: `${sortedEmergencies.length} active emergencies across the regional corridor affecting ${sortedEmergencies.reduce((acc, e) => acc + e.affectedPopulation, 0).toLocaleString()} residents. ${blockedRoutes.length} primary transport arteries are blocked; all active dispatches have been prioritized onto safe bypass routes.`,
    highestPriorityRegions: topEmergencies.map((e) => ({
      region: e.region,
      severity: e.severity,
      affectedPopulation: e.affectedPopulation,
      rationale: `${e.type} with ${e.weatherCondition}. ${e.notes}`,
    })),
    requiredSupplies: Array.from(aggregatedNeeds.entries()).map(([category, quantityNeeded]) => ({
      category,
      quantityNeeded,
      urgency: category === 'Drinking Water' || category === 'Medicines' ? 'Immediate' : 'High',
    })),
    recommendedSuppliers: state.warehouses.map((w) => {
      const items = state.supplies.filter((s) => s.warehouseId === w.id);
      const hasShortage = items.some((s) => s.status === 'Critical Shortage');
      return {
        supplierName: w.supplierName,
        warehouseName: w.name,
        supplyFocus: items.map((s) => s.category).join(', ') || 'General Relief',
        readiness: hasShortage ? 'Replenishment Needed' : 'Ready for Dispatch',
      };
    }),
    vehicleAssignments: state.orders
      .filter((o) => o.deliveryStatus !== 'Delivered')
      .slice(0, 5)
      .map((o) => {
        const route = state.routes.find((r) => r.id === o.assignedRouteId);
        return {
          vehicleId: o.assignedVehicleId === 'Unassigned' ? 'Pending (Assign Atlas-04)' : o.assignedVehicleId,
          destination: o.requestingLocation,
          cargo: `${o.quantity.toLocaleString()} ${o.unit} ${o.requiredCategory}`,
          routeName: route ? `${route.name} (${route.safetyStatus})` : o.assignedRouteId,
        };
      }),
    safeDeliveryRecommendations: [
      ...blockedRoutes.map(
        (b) => `Avoid ${b.name} (${b.hazardReason ?? 'Blocked'}); divert via ${b.recommendedAlternateId ?? 'elevated bypass'}.`
      ),
      ...safeRoutes.slice(0, 3).map((s) => `Prioritize ${s.name} (${s.safetyScore}% safety score, ${s.estimatedMinutes} min).`),
    ],
    expectedTimelines: state.orders
      .filter((o) => o.deliveryStatus !== 'Delivered')
      .map((o) => ({
        orderId: o.id,
        destination: o.requestingLocation,
        etaMinutes: o.etaMinutes,
        routeStatus: o.routeSafetyStatus,
      })),
  };
}

export async function runLiveGeminiCommand(
  query: string,
  state: RescuePlatformState
): Promise<{ ok: true; mode: 'live-gemini'; answer: string } | { ok: false; error: string }> {
  if (!ai) {
    return {
      ok: false,
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }
  try {
    const contextJson = summarizeStateForPrompt(state);
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Live Operations Data:\n${contextJson}\n\nCoordinator Question: ${query}`,
      config: {
        systemInstruction:
          'You are the RESCUE AI Emergency Command Center coordinating 5 specialized agents (Weather, Supply, Route, Vehicle, Emergency Coordinator). Answer concisely in plain, structured operational prose using ONLY the provided live operations data. Cite specific IDs, regions, quantities, route safety statuses, and ETAs.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const text = (response.text ?? '').trim();
    if (!text) {
      return { ok: false, error: 'Gemini returned an empty response.' };
    }
    return { ok: true, mode: 'live-gemini', answer: text };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to contact Gemini API.',
    };
  }
}

export async function runLiveGeminiActionPlan(
  state: RescuePlatformState
): Promise<{ ok: true; plan: ActionPlanReport } | { ok: false; error: string }> {
  if (!ai) {
    return {
      ok: false,
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }
  try {
    const contextJson = summarizeStateForPrompt(state);
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a comprehensive, synchronized 7-part Emergency Action Plan grounded strictly in this live operational state:\n${contextJson}`,
      config: {
        systemInstruction:
          'You are the RESCUE AI Emergency Coordination Agent. Produce an actionable, concise emergency response plan strictly matching the JSON schema using actual regions, suppliers, vehicles, routes, and orders from the live data.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            situationSummary: { type: Type.STRING },
            highestPriorityRegions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  region: { type: Type.STRING },
                  severity: { type: Type.STRING },
                  affectedPopulation: { type: Type.INTEGER },
                  rationale: { type: Type.STRING },
                },
              },
            },
            requiredSupplies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  quantityNeeded: { type: Type.INTEGER },
                  urgency: { type: Type.STRING },
                },
              },
            },
            recommendedSuppliers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  supplierName: { type: Type.STRING },
                  warehouseName: { type: Type.STRING },
                  supplyFocus: { type: Type.STRING },
                  readiness: { type: Type.STRING },
                },
              },
            },
            vehicleAssignments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  vehicleId: { type: Type.STRING },
                  destination: { type: Type.STRING },
                  cargo: { type: Type.STRING },
                  routeName: { type: Type.STRING },
                },
              },
            },
            safeDeliveryRecommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            expectedTimelines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  orderId: { type: Type.STRING },
                  destination: { type: Type.STRING },
                  etaMinutes: { type: Type.INTEGER },
                  routeStatus: { type: Type.STRING },
                },
              },
            },
          },
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw) as Omit<ActionPlanReport, 'mode' | 'generatedAt'>;
    return {
      ok: true,
      plan: {
        mode: 'live-gemini',
        generatedAt: new Date().toISOString(),
        situationSummary: parsed.situationSummary || 'Action plan generated.',
        highestPriorityRegions: parsed.highestPriorityRegions || [],
        requiredSupplies: parsed.requiredSupplies || [],
        recommendedSuppliers: parsed.recommendedSuppliers || [],
        vehicleAssignments: parsed.vehicleAssignments || [],
        safeDeliveryRecommendations: parsed.safeDeliveryRecommendations || [],
        expectedTimelines: parsed.expectedTimelines || [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to generate action plan via Gemini API.',
    };
  }
}
