import React, { useState } from 'react';
import { ShieldAlert, ArrowRight, Play, UserCheck } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { api } from '../services/api';
import type { UserProfile } from '../types/rescue';

interface AuthScreenProps {
  onDemoAuthenticated: (user: UserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onDemoAuthenticated }) => {
  const [demoName, setDemoName] = useState('Elena Vance');
  const [demoRole, setDemoRole] = useState<UserProfile['role']>('Operations Lead');
  const [demoLoading, setDemoLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleDirectDemoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDemoLoading(true);
    try {
      const res = await api.demoLogin(demoName, demoRole);
      onDemoAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Use Direct Demo Login above or allow popups.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = demoLoading || googleLoading;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Left Brand & Operations Context Panel */}
      <div className="lg:w-7/12 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900">
              RESCUE AI
            </span>
          </div>

          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance max-w-xl mb-4">
            Coordinated Disaster Relief &amp; Multi-Agent Logistics
          </h1>
          <p className="text-slate-600 text-base leading-relaxed max-w-xl mb-8">
            Launch directly with a demo operator session or sign in with Google to monitor floods,
            balance warehouse inventory, optimize safe delivery routes, and run autonomous multi-agent
            simulations.
          </p>

          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video max-w-xl">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/rescue_command_center_1796883201036.jpg"
                alt="Daylight emergency operations command center"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-blue-50 to-slate-100">
                <ShieldAlert className="w-10 h-10 text-blue-700 mb-3" />
                <p className="font-display font-semibold text-slate-800">
                  Regional Emergency Command Grid
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Weather · Supply · Route · Fleet · Coordination Agents
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-xl">
          <div>
            <p className="font-display font-semibold text-sm text-slate-900">5 Specialized Agents</p>
            <p className="text-xs text-slate-500 mt-1">
              Weather, supply, route, vehicle, and central command handoffs
            </p>
          </div>
          <div>
            <p className="font-display font-semibold text-sm text-slate-900">Safe-First Routing</p>
            <p className="text-xs text-slate-500 mt-1">
              Automatic bypass activation when bridges or roads flood
            </p>
          </div>
          <div>
            <p className="font-display font-semibold text-sm text-slate-900">Persistent SQL Ledger</p>
            <p className="text-xs text-slate-500 mt-1">
              All incidents, orders, and depot stocks saved to PostgreSQL
            </p>
          </div>
        </div>
      </div>

      {/* Right Direct Demo Login + Google Sign-In Card */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
            <UserCheck className="w-5 h-5" />
          </div>

          <h2 className="font-display text-2xl font-bold text-slate-900 mb-1.5">
            Quick Demo Access
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            Enter the command center in one click as a demo coordinator—no password required.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleDirectDemoLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Operator Name
              </label>
              <input
                type="text"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
                placeholder="Elena Vance"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Command Role
              </label>
              <select
                value={demoRole}
                onChange={(e) => setDemoRole(e.target.value as UserProfile['role'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="Operations Lead">Operations Lead</option>
                <option value="Logistics Coordinator">Logistics Coordinator</option>
                <option value="Field Commander">Field Commander</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-sm py-3 px-4 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{demoLoading ? 'Launching Workspace...' : 'Enter Demo Command Center'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400 font-medium">OR</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 text-slate-800 font-medium text-sm py-2.5 px-4 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0 text-blue-700" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.37-1.54 4.02-5.27 4.02-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.8 3.86 14.69 3 12.18 3 7.11 3 3 7.11 3 12.18s4.11 9.18 9.18 9.18c5.3 0 8.82-3.72 8.82-8.97 0-.6-.07-1.06-.15-1.29z"
              />
            </svg>
            <span>{googleLoading ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
