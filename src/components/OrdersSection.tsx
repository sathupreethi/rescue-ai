import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type {
  DeliveryRoute,
  DeliveryStatus,
  EmergencyEvent,
  PriorityLevel,
  ReliefOrder,
  ReliefVehicle,
  SupplyCategory,
  Warehouse,
} from '../types/rescue';

interface OrdersSectionProps {
  orders: ReliefOrder[];
  emergencies: EmergencyEvent[];
  warehouses: Warehouse[];
  vehicles: ReliefVehicle[];
  routes: DeliveryRoute[];
  onCreateOrder: (payload: {
    emergencyId: string;
    requiredCategory: SupplyCategory;
    quantity: number;
    assignedVehicleId?: string;
  }) => Promise<void>;
  onUpdateOrder: (
    id: string,
    patch: {
      assignedWarehouseId?: string;
      assignedVehicleId?: string;
      assignedRouteId?: string;
      deliveryStatus?: DeliveryStatus;
    }
  ) => Promise<void>;
  onDeleteOrder: (id: string) => Promise<void>;
}

const CATEGORIES: SupplyCategory[] = [
  'Drinking Water',
  'Food Packets',
  'Medicines',
  'Emergency Kits',
  'Blankets',
  'Shelter Tarps',
];

export const OrdersSection: React.FC<OrdersSectionProps> = ({
  orders,
  emergencies,
  warehouses,
  vehicles,
  routes,
  onCreateOrder,
  onUpdateOrder,
  onDeleteOrder,
}) => {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [showCreate, setShowCreate] = useState(false);

  const [emergencyId, setEmergencyId] = useState(emergencies[0]?.id ?? '');
  const [requiredCategory, setRequiredCategory] = useState<SupplyCategory>('Drinking Water');
  const [quantity, setQuantity] = useState(1200);
  const [assignedVehicleId, setAssignedVehicleId] = useState('Auto');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      if (priorityFilter !== 'All' && ord.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.requestingLocation.toLowerCase().includes(q) ||
        ord.requiredCategory.toLowerCase().includes(q) ||
        ord.assignedSupplier.toLowerCase().includes(q)
      );
    });
  }, [orders, search, priorityFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateOrder({
      emergencyId: emergencyId || emergencies[0]?.id || 'EMG-101',
      requiredCategory,
      quantity: Number(quantity),
      assignedVehicleId,
    });
    setShowCreate(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Smart Relief Order Management
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Orders are automatically prioritized by incident severity and essential need, with
            manual supplier, vehicle, and status overrides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showCreate ? 'Close Form' : 'Create Relief Order'}</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-blue-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-slate-900 text-base">
            New Relief Supply Request (Auto-Prioritized)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency / Region
              </label>
              <select
                value={emergencyId || emergencies[0]?.id}
                onChange={(e) => setEmergencyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                {emergencies.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.region} ({em.severity} · {em.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Required Supply
              </label>
              <select
                value={requiredCategory}
                onChange={(e) => setRequiredCategory(e.target.value as SupplyCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min={50}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vehicle Assignment
              </label>
              <select
                value={assignedVehicleId}
                onChange={(e) => setAssignedVehicleId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="Auto">Auto-Match Best Available</option>
                {vehicles
                  .filter((v) => v.status === 'Available')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.callsign} ({v.capacityUnits} cap)
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              Prioritize &amp; Dispatch Order
            </button>
          </div>
        </form>
      )}

      {/* Search & Priority Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, location, or supplier..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                priorityFilter === p
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Order &amp; Location</th>
                <th className="py-3 px-4">Supply &amp; Qty</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Assigned Supplier</th>
                <th className="py-3 px-4">Assigned Vehicle</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Delivery Status</th>
                <th className="py-3 px-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No relief orders match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((ord) => {
                  const prioColor =
                    ord.priority === 'Critical'
                      ? 'text-red-700'
                      : ord.priority === 'High'
                        ? 'text-amber-700'
                        : ord.priority === 'Medium'
                          ? 'text-blue-700'
                          : 'text-slate-600';

                  return (
                    <tr key={ord.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-800">
                          {ord.id}
                        </div>
                        <div className="font-medium text-slate-900">{ord.requestingLocation}</div>
                        <div className="text-xs text-slate-500">
                          {new Date(ord.requestTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{ord.requiredCategory}</div>
                        <div className="font-mono text-xs text-slate-600 tabular-nums">
                          {ord.quantity.toLocaleString()} {ord.unit}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div className={`text-xs font-bold ${prioColor}`}>
                          {ord.priority} ({ord.priorityScore}/99)
                        </div>
                        <div className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                          {ord.priorityReason}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ord.assignedWarehouseId}
                          onChange={(e) =>
                            onUpdateOrder(ord.id, { assignedWarehouseId: e.target.value })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 max-w-[160px]"
                        >
                          {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.supplierName}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ord.assignedVehicleId}
                          onChange={(e) =>
                            onUpdateOrder(ord.id, { assignedVehicleId: e.target.value })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                        >
                          <option value="Unassigned">Unassigned</option>
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.id} · {v.callsign}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ord.assignedRouteId}
                          onChange={(e) =>
                            onUpdateOrder(ord.id, { assignedRouteId: e.target.value })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 max-w-[155px]"
                        >
                          {routes.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.id} ({r.safetyStatus})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ord.deliveryStatus}
                          onChange={(e) =>
                            onUpdateOrder(ord.id, {
                              deliveryStatus: e.target.value as DeliveryStatus,
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Assigned">Assigned</option>
                          <option value="In Transit">In Transit</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(ord.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
