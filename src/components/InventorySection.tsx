import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  PackagePlus,
  Phone,
  Search,
  Trash2,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import type { SupplyCategory, SupplyItem, Warehouse } from '../types/rescue';

interface InventorySectionProps {
  warehouses: Warehouse[];
  supplies: SupplyItem[];
  onAddSupply: (payload: {
    warehouseId: string;
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
    minThreshold: number;
  }) => Promise<void>;
  onUpdateQuantity: (id: string, quantity: number) => Promise<void>;
  onDeleteSupply: (id: string) => Promise<void>;
}

const CATEGORIES: SupplyCategory[] = [
  'Drinking Water',
  'Food Packets',
  'Medicines',
  'Emergency Kits',
  'Blankets',
  'Shelter Tarps',
];

export const InventorySection: React.FC<InventorySectionProps> = ({
  warehouses,
  supplies,
  onAddSupply,
  onUpdateQuantity,
  onDeleteSupply,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SupplyCategory>('All');
  const [onlyShortages, setOnlyShortages] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? 'WH-01');
  const [category, setCategory] = useState<SupplyCategory>('Drinking Water');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1500);
  const [unit, setUnit] = useState('units');
  const [minThreshold, setMinThreshold] = useState(800);

  const shortages = useMemo(
    () => supplies.filter((s) => s.status !== 'Optimal'),
    [supplies]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return supplies.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (onlyShortages && item.status === 'Optimal') return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q) ||
        item.warehouseName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [supplies, search, categoryFilter, onlyShortages]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    await onAddSupply({
      warehouseId,
      category,
      itemName,
      quantity: Number(quantity),
      unit,
      minThreshold: Number(minThreshold),
    });
    setItemName('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Supply Chain &amp; Regional Warehouse Inventory
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor supplier reserves, catch low-stock thresholds early, and adjust depot
            allocations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showAdd ? <X className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
          <span>{showAdd ? 'Close Form' : 'Add Supply Stock'}</span>
        </button>
      </div>

      {/* Automatic Shortage Banner */}
      {shortages.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="font-display font-semibold text-sm text-slate-900">
                Supply Management Agent detected {shortages.length} low-stock or shortage line(s)
              </p>
              <p className="text-xs text-slate-700 mt-0.5">
                {shortages
                  .map((s) => `${s.category} at ${s.warehouseName} (${s.quantity} ${s.unit})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOnlyShortages((prev) => !prev)}
            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {onlyShortages ? 'Show All Stock' : 'Filter Shortages Only'}
          </button>
        </div>
      )}

      {/* Regional Warehouses & Suppliers Directory */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {warehouses.map((wh) => (
          <div key={wh.id} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-semibold text-blue-700">{wh.id}</span>
              <WarehouseIcon className="w-4 h-4 text-slate-400" />
            </div>
            <h3 className="font-display font-semibold text-sm text-slate-900">{wh.name}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{wh.supplierName}</p>
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <Phone className="w-3 h-3" />
                <span>{wh.contactPhone}</span>
              </span>
              <span className="font-mono font-medium text-slate-800">{wh.capacityPct}% cap</span>
            </div>
          </div>
        ))}
      </div>

      {/* Add Supply Modal/Form */}
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-blue-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-slate-900 text-base">
            Add New Supply Inventory Line
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Warehouse / Supplier
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.supplierName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupplyCategory)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Item Name</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Pediatric Hydration Packs"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low-Stock Threshold
              </label>
              <input
                type="number"
                min={50}
                value={minThreshold}
                onChange={(e) => setMinThreshold(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              Save Supply Item
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplies, suppliers, or warehouses..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Item &amp; Category</th>
                <th className="py-3 px-4">Warehouse / Supplier</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4 text-right">Threshold</th>
                <th className="py-3 px-4">Status &amp; Restock Guidance</th>
                <th className="py-3 px-4 text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No supply items match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const statusColor =
                    item.status === 'Critical Shortage'
                      ? 'text-red-700'
                      : item.status === 'Low Stock'
                        ? 'text-amber-700'
                        : 'text-green-700';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{item.itemName}</div>
                        <div className="text-xs text-slate-500">
                          <span className="font-mono">{item.id}</span> · {item.category}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-900 font-medium">{item.warehouseName}</div>
                        <div className="text-xs text-slate-500">{item.supplierName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {item.quantity.toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-500 tabular-nums">
                        {item.minThreshold.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className={`text-xs font-semibold ${statusColor}`}>{item.status}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.restockRecommendation}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.id, Math.max(0, item.quantity - 250))
                            }
                            className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-mono text-slate-700 cursor-pointer"
                          >
                            -250
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, item.quantity + 500)}
                            className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-mono text-slate-700 cursor-pointer"
                          >
                            +500
                          </button>
                          <button
                            type="button"
                            title="Delete supply line"
                            onClick={() => onDeleteSupply(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
