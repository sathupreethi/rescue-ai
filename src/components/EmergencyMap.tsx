import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Warehouse as WarehouseIcon,
  Truck,
  Navigation,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type {
  DeliveryRoute,
  EmergencyEvent,
  ReliefVehicle,
  Warehouse,
} from '../types/rescue';

interface EmergencyMapProps {
  emergencies: EmergencyEvent[];
  warehouses: Warehouse[];
  vehicles: ReliefVehicle[];
  routes: DeliveryRoute[];
  heightClass?: string;
}

type SelectedMapEntity =
  | { kind: 'emergency'; data: EmergencyEvent }
  | { kind: 'warehouse'; data: Warehouse }
  | { kind: 'vehicle'; data: ReliefVehicle }
  | { kind: 'route'; data: DeliveryRoute }
  | null;

export const EmergencyMap: React.FC<EmergencyMapProps> = ({
  emergencies,
  warehouses,
  vehicles,
  routes,
  heightClass = 'h-[440px]',
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [layerFilter, setLayerFilter] = useState<'all' | 'emergencies' | 'warehouses' | 'vehicles' | 'routes'>('all');
  const [selected, setSelected] = useState<SelectedMapEntity>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [45.522, -122.668],
      zoom: 12,
      zoomControl: true,
    });

    // OpenStreetMap tile layer (gracefully falls back to CSS grid canvas if offline/blocked)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render markers & routes cleanly when state or filter changes
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapInstanceRef.current;
    if (!group || !map) return;

    group.clearLayers();

    const showRoutes = layerFilter === 'all' || layerFilter === 'routes';
    const showEmergencies = layerFilter === 'all' || layerFilter === 'emergencies';
    const showWarehouses = layerFilter === 'all' || layerFilter === 'warehouses';
    const showVehicles = layerFilter === 'all' || layerFilter === 'vehicles';

    // 1. Routes
    if (showRoutes) {
      routes.forEach((route) => {
        const color =
          route.safetyStatus === 'Blocked'
            ? '#dc2626'
            : route.safetyStatus === 'Caution'
              ? '#d97706'
              : '#16a34a';
        const dashArray = route.safetyStatus === 'Blocked' ? '8 8' : route.safetyStatus === 'Caution' ? '5 6' : undefined;

        const polyline = L.polyline(route.waypoints, {
          color,
          weight: route.safetyStatus === 'Blocked' ? 4 : 4.5,
          opacity: route.safetyStatus === 'Blocked' ? 0.8 : 0.9,
          dashArray,
        });

        polyline.on('click', () => setSelected({ kind: 'route', data: route }));
        polyline.bindTooltip(`${route.name} (${route.safetyStatus})`, { sticky: true });
        polyline.addTo(group);
      });
    }

    // 2. Warehouses / Suppliers
    if (showWarehouses) {
      warehouses.forEach((wh) => {
        const icon = L.divIcon({
          className: 'custom-wh-pin',
          html: `<div style="width:28px;height:28px;border-radius:7px;background:#1d4ed8;color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.25);display:flex;align-items:center;justify-content:center;font-family:JetBrains Mono,monospace;font-size:10px;font-weight:700;">WH</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        const marker = L.marker([wh.lat, wh.lng], { icon });
        marker.on('click', () => setSelected({ kind: 'warehouse', data: wh }));
        marker.bindTooltip(`${wh.name} · ${wh.supplierName}`);
        marker.addTo(group);
      });
    }

    // 3. Emergencies
    if (showEmergencies) {
      emergencies.forEach((em) => {
        const color =
          em.severity === 'Critical'
            ? '#dc2626'
            : em.severity === 'High'
              ? '#d97706'
              : '#2563eb';
        const ring = L.circle([em.lat, em.lng], {
          radius: em.severity === 'Critical' ? 950 : 650,
          color,
          fillColor: color,
          fillOpacity: 0.16,
          weight: 1.5,
        });
        ring.on('click', () => setSelected({ kind: 'emergency', data: em }));
        ring.addTo(group);

        const icon = L.divIcon({
          className: 'custom-emg-pin',
          html: `<div style="width:28px;height:28px;border-radius:999px;background:${color};color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;">!</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        const marker = L.marker([em.lat, em.lng], { icon });
        marker.on('click', () => setSelected({ kind: 'emergency', data: em }));
        marker.bindTooltip(`${em.region} — ${em.severity} ${em.type}`);
        marker.addTo(group);
      });
    }

    // 4. Relief Vehicles
    if (showVehicles) {
      vehicles.forEach((veh) => {
        const bg =
          veh.status === 'En Route'
            ? '#0d9488'
            : veh.status === 'Delayed'
              ? '#d97706'
              : veh.status === 'Delivered'
                ? '#16a34a'
                : '#475569';
        const icon = L.divIcon({
          className: 'custom-veh-pin',
          html: `<div style="padding:2px 6px;border-radius:6px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.25);font-family:JetBrains Mono,monospace;font-size:10px;font-weight:700;white-space:nowrap;">${veh.id}</div>`,
          iconSize: [52, 22],
          iconAnchor: [26, 11],
        });
        const marker = L.marker([veh.lat, veh.lng], { icon });
        marker.on('click', () => setSelected({ kind: 'vehicle', data: veh }));
        marker.bindTooltip(`${veh.callsign} (${veh.status})`);
        marker.addTo(group);
      });
    }
  }, [emergencies, warehouses, vehicles, routes, layerFilter]);

  const activeDetails = useMemo(() => {
    if (selected) return selected;
    if (emergencies[0]) return { kind: 'emergency' as const, data: emergencies[0] };
    return null;
  }, [selected, emergencies]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-semibold text-slate-900 text-base">
            Live Regional Emergency &amp; Supply Corridor Map
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any marker or route segment to inspect operational telemetry
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'All Layers'],
              ['emergencies', 'Emergencies'],
              ['warehouses', 'Warehouses'],
              ['vehicles', 'Vehicles'],
              ['routes', 'Routes'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setLayerFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layerFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Map Canvas */}
        <div className={`lg:col-span-8 relative ${heightClass} min-h-[340px]`}>
          <div ref={mapContainerRef} className="w-full h-full z-0" />
        </div>

        {/* Selected Location Inspector */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-3">
              Map Legend &amp; Selected Asset
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 pb-4 mb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-600 inline-block shrink-0" />
                <span>Critical Zone</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-blue-700 inline-block shrink-0" />
                <span>Warehouse / Depot</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-teal-600 inline-block shrink-0" />
                <span>Active Vehicle</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-0.5 bg-green-600 inline-block shrink-0" />
                <span>Safe Corridor</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-red-600 inline-block shrink-0" />
                <span>Blocked Route</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-amber-600 inline-block shrink-0" />
                <span>Caution Route</span>
              </div>
            </div>

            {activeDetails?.kind === 'emergency' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-mono text-xs text-slate-500">{activeDetails.data.id}</p>
                    <h4 className="font-display font-semibold text-slate-900 text-sm">
                      {activeDetails.data.title}
                    </h4>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5 tabular-nums">
                  <p>
                    Region: <span className="font-medium text-slate-900">{activeDetails.data.region}</span>
                  </p>
                  <p>
                    Severity:{' '}
                    <span
                      className={`font-semibold ${
                        activeDetails.data.severity === 'Critical'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {activeDetails.data.severity}
                    </span>
                  </p>
                  <p>Weather: {activeDetails.data.weatherCondition}</p>
                  <p>
                    Affected Population:{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {activeDetails.data.affectedPopulation.toLocaleString()}
                    </span>
                  </p>
                  <p className="text-slate-500 pt-1">{activeDetails.data.notes}</p>
                </div>
              </div>
            )}

            {activeDetails?.kind === 'warehouse' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <WarehouseIcon className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-mono text-xs text-slate-500">{activeDetails.data.id}</p>
                    <h4 className="font-display font-semibold text-slate-900 text-sm">
                      {activeDetails.data.name}
                    </h4>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5 tabular-nums">
                  <p>Supplier: <span className="font-medium text-slate-900">{activeDetails.data.supplierName}</span></p>
                  <p>Sector: {activeDetails.data.region}</p>
                  <p>Capacity Utilization: <span className="font-mono font-medium text-slate-900">{activeDetails.data.capacityPct}%</span></p>
                  <p>Dispatch Line: {activeDetails.data.contactPhone}</p>
                </div>
              </div>
            )}

            {activeDetails?.kind === 'vehicle' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-mono text-xs text-slate-500">{activeDetails.data.id}</p>
                    <h4 className="font-display font-semibold text-slate-900 text-sm">
                      {activeDetails.data.callsign}
                    </h4>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5 tabular-nums">
                  <p>Vehicle Type: {activeDetails.data.type}</p>
                  <p>Status: <span className="font-semibold text-slate-900">{activeDetails.data.status}</span></p>
                  <p>Location: {activeDetails.data.currentLocation}</p>
                  <p>Destination: {activeDetails.data.assignedDestination}</p>
                  <p>
                    Load: <span className="font-mono">{activeDetails.data.loadedUnits.toLocaleString()}</span> /{' '}
                    <span className="font-mono">{activeDetails.data.capacityUnits.toLocaleString()}</span> units
                  </p>
                  {activeDetails.data.etaMinutes > 0 && (
                    <p>Estimated Arrival: <span className="font-mono font-semibold text-blue-700">{activeDetails.data.etaMinutes} min</span></p>
                  )}
                </div>
              </div>
            )}

            {activeDetails?.kind === 'route' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <Navigation className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-mono text-xs text-slate-500">{activeDetails.data.id}</p>
                    <h4 className="font-display font-semibold text-slate-900 text-sm">
                      {activeDetails.data.name}
                    </h4>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5 tabular-nums">
                  <p>
                    Safety Status:{' '}
                    <span
                      className={`font-semibold ${
                        activeDetails.data.safetyStatus === 'Blocked'
                          ? 'text-red-700'
                          : activeDetails.data.safetyStatus === 'Caution'
                            ? 'text-amber-700'
                            : 'text-green-700'
                      }`}
                    >
                      {activeDetails.data.safetyStatus} ({activeDetails.data.safetyScore}/100)
                    </span>
                  </p>
                  <p>Corridor: {activeDetails.data.originName} &rarr; {activeDetails.data.destinationName}</p>
                  <p>Distance / ETA: <span className="font-mono">{activeDetails.data.distanceKm} km · {activeDetails.data.estimatedMinutes} min</span></p>
                  {activeDetails.data.hazardReason && (
                    <p className="text-red-700">{activeDetails.data.hazardReason}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>{emergencies.length} incidents · {vehicles.length} vehicles</span>
            </span>
            <span className="flex items-center gap-1 text-green-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Safe-First</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
