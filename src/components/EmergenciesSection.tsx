import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  EmergencyEvent,
  EmergencyStatus,
  SeverityLevel,
  SupplyCategory,
} from '../types/rescue';

interface EmergenciesSectionProps {
  emergencies: EmergencyEvent[];
  onCreateEmergency: (payload: {
    title: string;
    type: string;
    region: string;
    severity: SeverityLevel;
    weatherCondition: string;
    affectedPopulation: number;
    primarySupplyCategory: SupplyCategory;
    primarySupplyQuantity: number;
    notes: string;
  }) => Promise<void>;
  onUpdateEmergency: (
    id: string,
    patch: { severity?: SeverityLevel; status?: EmergencyStatus }
  ) => Promise<void>;
  onDeleteEmergency: (id: string) => Promise<void>;
}

const SEVERITIES: SeverityLevel[] = ['Low', 'Moderate', 'High', 'Critical'];
const STATUSES: EmergencyStatus[] = ['Active', 'Monitoring', 'Contained', 'Resolved'];
const CATEGORIES: SupplyCategory[] = [
  'Drinking Water',
  'Food Packets',
  'Medicines',
  'Emergency Kits',
  'Blankets',
  'Shelter Tarps',
];

export const EmergenciesSection: React.FC<EmergenciesSectionProps> = ({
  emergencies,
  onCreateEmergency,
  onUpdateEmergency,
  onDeleteEmergency,
}) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState('Flood');
  const [region, setRegion] = useState('');
  const [severity, setSeverity] = useState<SeverityLevel>('High');
  const [weatherCondition, setWeatherCondition] = useState('Heavy Rain · 64 mm/hr');
  const [affectedPopulation, setAffectedPopulation] = useState(4500);
  const [primarySupplyCategory, setPrimarySupplyCategory] =
    useState<SupplyCategory>('Drinking Water');
  const [primarySupplyQuantity, setPrimarySupplyQuantity] = useState(2000);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return emergencies.filter((em) => {
      if (severityFilter !== 'All' && em.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        em.title.toLowerCase().includes(q) ||
        em.region.toLowerCase().includes(q) ||
        em.type.toLowerCase().includes(q) ||
        em.id.toLowerCase().includes(q)
      );
    });
  }, [emergencies, search, severityFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !region.trim()) return;
    setSubmitting(true);
    try {
      await onCreateEmergency({
        title,
        type,
        region,
        severity,
        weatherCondition,
        affectedPopulation: Number(affectedPopulation),
        primarySupplyCategory,
        primarySupplyQuantity: Number(primarySupplyQuantity),
        notes,
      });
      setTitle('');
      setRegion('');
      setNotes('');
      setShowAdd(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Emergency Monitoring &amp; Weather Risk
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Track active disasters, affected populations, and severity escalations. New incidents
            automatically trigger multi-agent dispatch evaluation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAdd ? 'Close Form' : 'Log New Emergency'}</span>
        </button>
      </div>

      {/* Add Emergency Form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-blue-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-slate-900 text-base">
            Report New Emergency Incident
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Incident Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Oak Creek Flash Flood"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Flood">Flood</option>
                <option value="Severe Rainfall">Severe Rainfall</option>
                <option value="Landslide">Landslide</option>
                <option value="Water Shortage">Water Shortage</option>
                <option value="Infrastructure Disruption">Infrastructure Disruption</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Affected Region
              </label>
              <input
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. Riverbend District"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Severity Level
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Weather Conditions
              </label>
              <input
                type="text"
                value={weatherCondition}
                onChange={(e) => setWeatherCondition(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Affected Population
              </label>
              <input
                type="number"
                min={50}
                value={affectedPopulation}
                onChange={(e) => setAffectedPopulation(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Supply Needed
              </label>
              <select
                value={primarySupplyCategory}
                onChange={(e) => setPrimarySupplyCategory(e.target.value as SupplyCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Required Quantity
              </label>
              <input
                type="number"
                min={50}
                value={primarySupplyQuantity}
                onChange={(e) => setPrimarySupplyQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Field Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shelter access, bridge clearance, etc."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Coordinating Agents...' : 'Submit & Coordinate Response'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by region, incident type, or ID..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['All', 'Critical', 'High', 'Moderate', 'Low'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSeverityFilter(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === lvl
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Emergency Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display font-semibold text-slate-900">No matching emergencies</p>
          <p className="text-sm text-slate-500 mt-1">
            Adjust your filter criteria or log a new emergency event.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((em) => {
            const sevTextColor =
              em.severity === 'Critical'
                ? 'text-red-700'
                : em.severity === 'High'
                  ? 'text-amber-700'
                  : em.severity === 'Moderate'
                    ? 'text-blue-700'
                    : 'text-slate-700';

            return (
              <div
                key={em.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono font-semibold text-slate-700">{em.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{em.type}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${sevTextColor}`}>
                          {em.severity} Severity
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-slate-900 text-base mt-1">
                        {em.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      title="Delete emergency"
                      onClick={() => onDeleteEmergency(em.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-sm text-slate-600 mb-3">{em.notes}</p>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Affected Region</span>
                      <span className="font-medium text-slate-900">{em.region}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 flex items-center gap-1">
                        <CloudRain className="w-3.5 h-3.5 text-blue-600" />
                        <span>Weather</span>
                      </span>
                      <span className="font-medium text-slate-900">{em.weatherCondition}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        <span>Population</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {em.affectedPopulation.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-slate-600">
                    <span className="text-slate-500 font-medium">Required Supplies: </span>
                    {em.requiredSupplies.map((req, idx) => (
                      <span key={req.category}>
                        {idx > 0 && ' · '}
                        <span className="font-mono font-semibold text-slate-800">
                          {req.quantity.toLocaleString()}
                        </span>{' '}
                        {req.category}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Controls: Update Severity & Status */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-slate-400" />
                    <label className="text-xs text-slate-500">Severity</label>
                    <select
                      value={em.severity}
                      onChange={(e) =>
                        onUpdateEmergency(em.id, { severity: e.target.value as SeverityLevel })
                      }
                      className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 cursor-pointer"
                    >
                      {SEVERITIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">Status</label>
                    <select
                      value={em.status}
                      onChange={(e) =>
                        onUpdateEmergency(em.id, { status: e.target.value as EmergencyStatus })
                      }
                      className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 cursor-pointer"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
