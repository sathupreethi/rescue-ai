import React from 'react';
import { Navigation, ShieldAlert, ShieldCheck, Truck } from 'lucide-react';
import type {
  DeliveryRoute,
  ReliefVehicle,
  RouteSafetyStatus,
  VehicleStatus,
} from '../types/rescue';

interface DeliveriesSectionProps {
  vehicles: ReliefVehicle[];
  routes: DeliveryRoute[];
  onUpdateRouteStatus: (
    id: string,
    safetyStatus: RouteSafetyStatus,
    hazardReason?: string
  ) => Promise<void>;
  onUpdateVehicle: (
    id: string,
    patch: { status?: VehicleStatus; progressPct?: number }
  ) => Promise<void>;
}

export const DeliveriesSection: React.FC<DeliveriesSectionProps> = ({
  vehicles,
  routes,
  onUpdateRouteStatus,
  onUpdateVehicle,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Delivery Fleet &amp; Route Safety Optimization
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Track live vehicle progress and road corridor conditions. Marking a corridor Blocked or
          Caution prompts the Route Optimization Agent to divert active convoys onto safe routes.
        </p>
      </div>

      {/* Vehicle Tracking Grid */}
      <div>
        <h3 className="font-display font-semibold text-slate-900 text-base mb-3">
          Active Relief Vehicles ({vehicles.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {vehicles.map((veh) => {
            const linkedRoute = routes.find((r) => r.id === veh.routeId);
            const statusTextColor =
              veh.status === 'En Route'
                ? 'text-teal-700'
                : veh.status === 'Delivered'
                  ? 'text-green-700'
                  : veh.status === 'Delayed'
                    ? 'text-red-700'
                    : 'text-slate-700';

            return (
              <div
                key={veh.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">{veh.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{veh.type}</span>
                      </div>
                      <h4 className="font-display font-bold text-slate-900 text-base mt-0.5">
                        {veh.callsign}
                      </h4>
                    </div>
                    <Truck className="w-4 h-4 text-blue-700 shrink-0 mt-1" />
                  </div>

                  <div className="text-xs text-slate-600 space-y-1.5 tabular-nums mt-3">
                    <p>
                      Status: <span className={`font-semibold ${statusTextColor}`}>{veh.status}</span>
                      {veh.assignedOrderId && (
                        <>
                          {' '}
                          · Order <span className="font-mono">{veh.assignedOrderId}</span>
                        </>
                      )}
                    </p>
                    <p>Current Location: {veh.currentLocation}</p>
                    <p>Destination: {veh.assignedDestination}</p>
                    <p>
                      Cargo Capacity:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {veh.loadedUnits.toLocaleString()} / {veh.capacityUnits.toLocaleString()}
                      </span>{' '}
                      units
                    </p>
                    {linkedRoute && (
                      <p>
                        Corridor: {linkedRoute.name} (
                        <span
                          className={
                            linkedRoute.safetyStatus === 'Safe'
                              ? 'text-green-700 font-semibold'
                              : linkedRoute.safetyStatus === 'Caution'
                                ? 'text-amber-700 font-semibold'
                                : 'text-red-700 font-semibold'
                          }
                        >
                          {linkedRoute.safetyStatus}
                        </span>
                        )
                      </p>
                    )}
                  </div>

                  {/* Delivery Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-slate-600 mb-1 tabular-nums">
                      <span>Delivery Progress</span>
                      <span className="font-mono font-semibold">
                        {veh.progressPct}% {veh.etaMinutes > 0 ? `· ${veh.etaMinutes}m ETA` : ''}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          veh.status === 'Delivered' ? 'bg-green-600' : 'bg-blue-700'
                        }`}
                        style={{ width: `${veh.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <select
                    value={veh.status}
                    onChange={(e) =>
                      onUpdateVehicle(veh.id, { status: e.target.value as VehicleStatus })
                    }
                    className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 cursor-pointer"
                  >
                    <option value="Available">Available</option>
                    <option value="Loading">Loading</option>
                    <option value="En Route">En Route</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Delivered">Delivered</option>
                  </select>

                  {veh.status !== 'Delivered' && veh.status !== 'Available' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVehicle(veh.id, {
                          progressPct: Math.min(100, veh.progressPct + 25),
                          status: veh.progressPct + 25 >= 100 ? 'Delivered' : 'En Route',
                        })
                      }
                      className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      Advance +25%
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Route Safety & Rerouting Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display font-semibold text-slate-900 text-base">
              Regional Delivery Corridors &amp; Route Safety
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Toggle safety status to simulate flooding or roadblocks and trigger Route Agent
              rerouting
            </p>
          </div>
          <Navigation className="w-4 h-4 text-blue-700" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Origin &rarr; Destination</th>
                <th className="py-3 px-4 text-right">Distance / ETA</th>
                <th className="py-3 px-4 text-right">Safety Score</th>
                <th className="py-3 px-4">Hazard / Alternate</th>
                <th className="py-3 px-4 text-right">Set Road Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {routes.map((rt) => (
                <tr key={rt.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <div className="font-mono text-xs font-semibold text-slate-500">{rt.id}</div>
                    <div className="font-medium text-slate-900">{rt.name}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">
                    <div>{rt.originName}</div>
                    <div className="font-medium text-slate-900 mt-0.5">&rarr; {rt.destinationName}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {rt.distanceKm} km · {rt.estimatedMinutes} min
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                        rt.safetyStatus === 'Safe'
                          ? 'text-green-700'
                          : rt.safetyStatus === 'Caution'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {rt.safetyStatus === 'Safe' ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      )}
                      {rt.safetyScore}/100
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                    {rt.hazardReason ? (
                      <span className="text-red-700">{rt.hazardReason}</span>
                    ) : (
                      <span className="text-green-700">Clear elevated corridor</span>
                    )}
                    {rt.recommendedAlternateId && (
                      <div className="text-blue-700 font-medium mt-0.5">
                        Recommended bypass: {rt.recommendedAlternateId}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <select
                      value={rt.safetyStatus}
                      onChange={(e) => {
                        const next = e.target.value as RouteSafetyStatus;
                        onUpdateRouteStatus(
                          rt.id,
                          next,
                          next === 'Blocked'
                            ? 'Manual flood/debris closure triggered by operations desk.'
                            : next === 'Caution'
                              ? 'Standing water reported; high-clearance vehicles only.'
                              : undefined
                        );
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 cursor-pointer"
                    >
                      <option value="Safe">Safe</option>
                      <option value="Caution">Caution</option>
                      <option value="Blocked">Blocked</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
