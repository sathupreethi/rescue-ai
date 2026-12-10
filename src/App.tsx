import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldAlert,
  Truck,
  X,
} from 'lucide-react';
import type { RescuePlatformState, UserProfile } from './types/rescue';
import { auth, logOut, onAuthStateChanged } from './lib/firebase';
import { api } from './services/api';
import { AuthScreen } from './components/AuthScreen';
import { OverviewSection, type NavTab } from './components/OverviewSection';
import { EmergenciesSection } from './components/EmergenciesSection';
import { InventorySection } from './components/InventorySection';
import { OrdersSection } from './components/OrdersSection';
import { DeliveriesSection } from './components/DeliveriesSection';
import { CommandCenterSection } from './components/CommandCenterSection';
import { AgentsSection } from './components/AgentsSection';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Command Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'emergencies', label: 'Emergencies', icon: <AlertTriangle className="w-4 h-4" /> },
  { id: 'inventory', label: 'Supply & Warehouses', icon: <Package className="w-4 h-4" /> },
  { id: 'orders', label: 'Relief Orders', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'deliveries', label: 'Fleet & Routes', icon: <Truck className="w-4 h-4" /> },
  { id: 'command', label: 'AI Command Center', icon: <Bot className="w-4 h-4" /> },
  { id: 'agents', label: 'Agent Monitor', icon: <Activity className="w-4 h-4" /> },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [state, setState] = useState<RescuePlatformState | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [loadingState, setLoadingState] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Subscribe to Firebase Auth state & sync profile + platform state from PostgreSQL
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setState(null);
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      setLoadingState(true);
      try {
        const [profileRes, stateRes] = await Promise.all([
          api.fetchProfile(),
          api.fetchState(),
        ]);
        setUser(profileRes.user);
        setState(stateRes.state);
        setGeminiConfigured(stateRes.geminiConfigured);
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'Failed to load operational state.');
      } finally {
        setLoadingState(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const unreadCount = useMemo(
    () => state?.notifications.filter((n) => !n.read).length ?? 0,
    [state]
  );

  const criticalEmergencyCount = useMemo(
    () =>
      state?.emergencies.filter((e) => e.severity === 'Critical' && e.status !== 'Resolved')
        .length ?? 0,
    [state]
  );

  const handleSignOut = async () => {
    await logOut();
    setUser(null);
    setState(null);
  };

  const handleRunSimulation = async () => {
    setSimLoading(true);
    try {
      const res = await api.runSimulation();
      setState(res.state);
      setToast('Autonomous Flood Simulation active across all 5 AI agents.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setSimLoading(false);
    }
  };

  const handleResetSimulation = async () => {
    setSimLoading(true);
    try {
      const res = await api.resetSimulation();
      setState(res.state);
      setToast('Simulation reset to baseline regional state.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSimLoading(false);
    }
  };

  const handleDemoAuthenticated = async (demoUser: UserProfile) => {
    setUser(demoUser);
    setLoadingState(true);
    try {
      const stateRes = await api.fetchState();
      setState(stateRes.state);
      setGeminiConfigured(stateRes.geminiConfigured);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed to load operational state.');
    } finally {
      setLoadingState(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Initializing command center...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onDemoAuthenticated={handleDemoAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((p) => !p)}
            aria-label="Toggle navigation"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
              RESCUE AI
            </span>
          </div>
        </div>

        {/* Center Operational Status & Clock */}
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-600 tabular-nums">
          <span
            className={`font-semibold ${
              criticalEmergencyCount > 0 ? 'text-red-700' : 'text-green-700'
            }`}
          >
            {criticalEmergencyCount > 0
              ? `${criticalEmergencyCount} Critical Incident(s) Active`
              : 'Regional Grid Nominal'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-700">
            {clock.toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* Right: Notifications & Profile */}
        <div className="flex items-center gap-3 shrink-0 relative">
          <button
            type="button"
            onClick={() => setNotifOpen((p) => !p)}
            aria-label="Notifications"
            className="relative p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && state && (
            <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="font-display font-semibold text-sm text-slate-900">
                  Operational Alerts ({unreadCount} unread)
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.markAllNotificationsRead();
                    setState(res.state);
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {state.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 text-xs ${n.read ? 'bg-white' : 'bg-blue-50/40'}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`font-semibold ${
                          n.level === 'critical'
                            ? 'text-red-700'
                            : n.level === 'warning'
                              ? 'text-amber-700'
                              : 'text-green-700'
                        }`}
                      >
                        {n.level.toUpperCase()}
                      </span>
                      <span className="font-mono text-slate-400">
                        {new Date(n.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/coordinator_avatar_1796883201385.jpg"
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-blue-700">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold text-slate-900 leading-tight">{user.name}</div>
              <div className="text-[11px] text-slate-500 leading-tight">{user.role}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex relative">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'block fixed inset-y-16 left-0 z-20 w-64 shadow-xl' : 'hidden'
          } lg:block lg:w-64 bg-white border-r border-slate-200 shrink-0 p-4 flex flex-col justify-between`}
        >
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className={active ? 'text-blue-700' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-8 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-2">
            <label className="block text-[11px] font-medium text-slate-500">
              Operator Role
            </label>
            <select
              value={user.role}
              onChange={async (e) => {
                const nextRole = e.target.value as UserProfile['role'];
                const res = await api.updateProfile(nextRole, user.department);
                setUser(res.user);
                setToast(`Role updated to ${nextRole}.`);
              }}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-800"
            >
              <option value="Operations Lead">Operations Lead</option>
              <option value="Logistics Coordinator">Logistics Coordinator</option>
              <option value="Field Commander">Field Commander</option>
            </select>
            <p className="truncate">{user.email}</p>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {toast && (
            <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 flex items-center justify-between">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loadingState || !state ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-xl border border-slate-200 bg-white animate-pulse p-4"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewSection
                  state={state}
                  onNavigate={setActiveTab}
                  onRunSimulation={handleRunSimulation}
                  onResetSimulation={handleResetSimulation}
                  simLoading={simLoading}
                />
              )}

              {activeTab === 'emergencies' && (
                <EmergenciesSection
                  emergencies={state.emergencies}
                  onCreateEmergency={async (payload) => {
                    const res = await api.createEmergency(payload);
                    setState(res.state);
                    setToast('Emergency logged and coordinated across all 5 AI agents.');
                  }}
                  onUpdateEmergency={async (id, patch) => {
                    const res = await api.updateEmergency(id, patch);
                    setState(res.state);
                    setToast('Emergency updated; order priorities synchronized.');
                  }}
                  onDeleteEmergency={async (id) => {
                    const res = await api.deleteEmergency(id);
                    setState(res.state);
                    setToast('Emergency record removed.');
                  }}
                />
              )}

              {activeTab === 'inventory' && (
                <InventorySection
                  warehouses={state.warehouses}
                  supplies={state.supplies}
                  onAddSupply={async (payload) => {
                    const res = await api.addSupply(payload);
                    setState(res.state);
                    setToast('New supply stock added to depot ledger.');
                  }}
                  onUpdateQuantity={async (id, quantity) => {
                    const res = await api.updateSupplyQuantity(id, quantity);
                    setState(res.state);
                    setToast('Supply inventory updated and audited by Supply Agent.');
                  }}
                  onDeleteSupply={async (id) => {
                    const res = await api.deleteSupply(id);
                    setState(res.state);
                    setToast('Supply line removed.');
                  }}
                />
              )}

              {activeTab === 'orders' && (
                <OrdersSection
                  orders={state.orders}
                  emergencies={state.emergencies}
                  warehouses={state.warehouses}
                  vehicles={state.vehicles}
                  routes={state.routes}
                  onCreateOrder={async (payload) => {
                    const res = await api.createOrder(payload);
                    setState(res.state);
                    setToast('Relief order prioritized and dispatched.');
                  }}
                  onUpdateOrder={async (id, patch) => {
                    const res = await api.updateOrder(id, patch);
                    setState(res.state);
                    setToast('Relief order assignments updated.');
                  }}
                  onDeleteOrder={async (id) => {
                    const res = await api.deleteOrder(id);
                    setState(res.state);
                    setToast('Relief order deleted.');
                  }}
                />
              )}

              {activeTab === 'deliveries' && (
                <DeliveriesSection
                  vehicles={state.vehicles}
                  routes={state.routes}
                  onUpdateRouteStatus={async (id, safetyStatus, hazardReason) => {
                    const res = await api.updateRouteStatus(id, safetyStatus, hazardReason);
                    setState(res.state);
                    setToast(`Route ${id} updated to ${safetyStatus}; Coordinator notified.`);
                  }}
                  onUpdateVehicle={async (id, patch) => {
                    const res = await api.updateVehicle(id, patch);
                    setState(res.state);
                    setToast(`Vehicle ${id} status updated.`);
                  }}
                />
              )}

              {activeTab === 'command' && (
                <CommandCenterSection geminiConfigured={geminiConfigured} />
              )}

              {activeTab === 'agents' && (
                <AgentsSection
                  agents={state.agents}
                  simulationActive={state.simulationActive}
                  simulationTimeline={state.simulationTimeline}
                  simLoading={simLoading}
                  onRunSimulation={handleRunSimulation}
                  onResetSimulation={handleResetSimulation}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
