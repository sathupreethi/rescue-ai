import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Package,
  Truck,
  ClipboardList,
  CheckCircle2,
  BellRing,
  ArrowRight,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { RescuePlatformState } from '../types/rescue';
import { EmergencyMap } from './EmergencyMap';

export type NavTab =
  | 'overview'
  | 'emergencies'
  | 'inventory'
  | 'orders'
  | 'deliveries'
  | 'command'
  | 'agents';

interface OverviewSectionProps {
  state: RescuePlatformState;
  onNavigate: (tab: NavTab) => void;
  onRunSimulation: () => void;
  onResetSimulation: () => void;
  simLoading: boolean;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  state,
  onNavigate,
  onRunSimulation,
  onResetSimulation,
  simLoading,
}) => {
  const stats = useMemo(() => {
    const activeEmergencies = state.emergencies.filter((e) => e.status !== 'Resolved').length;
    const totalSupplyUnits = state.supplies.reduce((sum, s) => sum + s.quantity, 0);
    const activeVehicles = state.vehicles.filter(
      (v) => v.status === 'En Route' || v.status === 'Loading' || v.status === 'Available'
    ).length;
    const pendingOrders = state.orders.filter((o) => o.deliveryStatus !== 'Delivered').length;
    const deliveredOrders = state.orders.filter((o) => o.deliveryStatus === 'Delivered').length;
    const criticalAlerts =
      state.emergencies.filter((e) => e.severity === 'Critical' && e.status !== 'Resolved').length +
      state.supplies.filter((s) => s.status === 'Critical Shortage').length +
      state.routes.filter((r) => r.safetyStatus === 'Blocked').length;

    return {
      activeEmergencies,
      totalSupplyUnits,
      activeVehicles,
      pendingOrders,
      deliveredOrders,
      criticalAlerts,
    };
  }, [state]);

  const supplyChartData = useMemo(() => {
    const byCat = new Map<string, { category: string; available: number; threshold: number }>();
    for (const item of state.supplies) {
      const existing = byCat.get(item.category) ?? {
        category: item.category.replace('Drinking ', '').replace(' Packets', '').replace(' Kits', ''),
        available: 0,
        threshold: 0,
      };
      existing.available += item.quantity;
      existing.threshold += item.minThreshold;
      byCat.set(item.category, existing);
    }
    return Array.from(byCat.values());
  }, [state.supplies]);

  const fleetChartData = useMemo(() => {
    const counts = { Available: 0, Loading: 0, 'En Route': 0, Delayed: 0, Delivered: 0 };
    state.vehicles.forEach((v) => {
      counts[v.status] = (counts[v.status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [state.vehicles]);

  const cards: Array<{
    label: string;
    value: string;
    subtext: string;
    icon: React.ReactNode;
    accentClass: string;
    targetTab: NavTab;
  }> = [
    {
      label: 'Active Emergencies',
      value: String(stats.activeEmergencies),
      subtext: `${state.emergencies.filter((e) => e.severity === 'Critical').length} critical severity`,
      icon: <AlertTriangle className="w-4 h-4 text-red-600" />,
      accentClass: 'bg-red-50',
      targetTab: 'emergencies',
    },
    {
      label: 'Available Supply Units',
      value: stats.totalSupplyUnits.toLocaleString(),
      subtext: `${state.supplies.filter((s) => s.status !== 'Optimal').length} low/shortage lines`,
      icon: <Package className="w-4 h-4 text-blue-700" />,
      accentClass: 'bg-blue-50',
      targetTab: 'inventory',
    },
    {
      label: 'Active Relief Vehicles',
      value: `${stats.activeVehicles} / ${state.vehicles.length}`,
      subtext: `${state.vehicles.filter((v) => v.status === 'Available').length} ready for dispatch`,
      icon: <Truck className="w-4 h-4 text-teal-700" />,
      accentClass: 'bg-teal-50',
      targetTab: 'deliveries',
    },
    {
      label: 'Pending Relief Orders',
      value: String(stats.pendingOrders),
      subtext: `${state.orders.filter((o) => o.priority === 'Critical' && o.deliveryStatus !== 'Delivered').length} critical priority`,
      icon: <ClipboardList className="w-4 h-4 text-amber-600" />,
      accentClass: 'bg-amber-50',
      targetTab: 'orders',
    },
    {
      label: 'Successful Deliveries',
      value: String(stats.deliveredOrders),
      subtext: 'Verified shelter drops',
      icon: <CheckCircle2 className="w-4 h-4 text-green-700" />,
      accentClass: 'bg-green-50',
      targetTab: 'orders',
    },
    {
      label: 'Critical Alerts',
      value: String(stats.criticalAlerts),
      subtext: 'Floods, shortages & road blocks',
      icon: <BellRing className="w-4 h-4 text-red-600" />,
      accentClass: 'bg-red-50',
      targetTab: 'agents',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Simulation Control & Multi-Agent Status Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Regional Disaster &amp; Relief Operations Overview
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Five specialized AI agents synchronize weather risk, depot inventory, corridor safety,
            and fleet assignment in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {state.simulationActive && (
            <button
              type="button"
              disabled={simLoading}
              onClick={onResetSimulation}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Simulation</span>
            </button>
          )}
          <button
            type="button"
            disabled={simLoading}
            onClick={onRunSimulation}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{simLoading ? 'Running Simulation...' : 'RUN EMERGENCY SIMULATION'}</span>
          </button>
        </div>
      </div>

      {/* Live Autonomous Flood Simulation Timeline (when active) */}
      {state.simulationActive && state.simulationTimeline.length > 0 && (
        <div className="bg-white border border-blue-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-semibold text-slate-900 text-base">
                Autonomous Flood Response Timeline — Cascade Valley Sector
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Coordinated handoff from Weather Detection to Priority Convoy Dispatch
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Inspect Agent Logs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {state.simulationTimeline.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span className="font-mono font-semibold text-blue-700">Step 0{item.step}</span>
                  <span>{item.agentName}</span>
                </div>
                <p className="font-display font-semibold text-sm text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6 Overview Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.targetTab)}
            className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.accentClass}`}>
                {card.icon}
              </span>
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {card.value}
            </div>
            <p className="text-xs text-slate-500 mt-1 truncate">{card.subtext}</p>
          </button>
        ))}
      </div>

      {/* Live Interactive Emergency Map */}
      <EmergencyMap
        emergencies={state.emergencies}
        warehouses={state.warehouses}
        vehicles={state.vehicles}
        routes={state.routes}
      />

      {/* Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-slate-900 text-base">
                Regional Supply Stock vs. Minimum Threshold
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Aggregated units across all 4 regional depots
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage Stock
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="available" name="Available Units" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="threshold" name="Safety Threshold" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-slate-900 text-base">
                Relief Fleet Deployment Breakdown
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live operational allocation across vehicles
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('deliveries')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              View Routes &amp; Fleet
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fleetChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Vehicles" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
