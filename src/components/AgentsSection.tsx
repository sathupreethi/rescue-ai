import React, { useState } from 'react';
import {
  CloudRain,
  Package,
  Navigation,
  Truck,
  ShieldAlert,
  ArrowRight,
  Play,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AgentId, AgentState, SimulationStepEvent } from '../types/rescue';

interface AgentsSectionProps {
  agents: AgentState[];
  simulationActive: boolean;
  simulationTimeline: SimulationStepEvent[];
  simLoading: boolean;
  onRunSimulation: () => void;
  onResetSimulation: () => void;
}

const AGENT_ICONS: Record<AgentId, React.ReactNode> = {
  weather: <CloudRain className="w-5 h-5 text-blue-700" />,
  supply: <Package className="w-5 h-5 text-indigo-700" />,
  route: <Navigation className="w-5 h-5 text-amber-700" />,
  vehicle: <Truck className="w-5 h-5 text-teal-700" />,
  coordinator: <ShieldAlert className="w-5 h-5 text-red-700" />,
};

export const AgentsSection: React.FC<AgentsSectionProps> = ({
  agents,
  simulationActive,
  simulationTimeline,
  simLoading,
  onRunSimulation,
  onResetSimulation,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>('weather');

  const selectedAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Multi-Agent Collaboration &amp; Activity Monitor
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Observe how upstream weather and stock telemetry shape downstream routing, fleet
            dispatch, and central emergency prioritization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {simulationActive && (
            <button
              type="button"
              disabled={simLoading}
              onClick={onResetSimulation}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Simulation</span>
            </button>
          )}
          <button
            type="button"
            disabled={simLoading}
            onClick={onRunSimulation}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{simLoading ? 'Running...' : 'RUN EMERGENCY SIMULATION'}</span>
          </button>
        </div>
      </div>

      {/* Animated Collaboration Flow Diagram */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="font-display font-semibold text-slate-900 text-sm mb-4">
          Collaborative Decision Pipeline
        </h3>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2">
          {agents.map((ag, idx) => {
            const isSelected = ag.id === selectedAgentId;
            const statusTextColor =
              ag.status === 'Alert'
                ? 'text-red-700'
                : ag.status === 'Processing'
                  ? 'text-amber-700'
                  : ag.status === 'Completed'
                    ? 'text-green-700'
                    : 'text-blue-700';

            return (
              <React.Fragment key={ag.id}>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => setSelectedAgentId(ag.id)}
                  className={`flex-1 text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    {AGENT_ICONS[ag.id]}
                    <span className={`text-xs font-semibold ${statusTextColor}`}>{ag.status}</span>
                  </div>
                  <div className="font-display font-semibold text-sm text-slate-900">
                    {ag.shortName}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 line-clamp-2">{ag.currentTask}</div>
                </motion.button>

                {idx < agents.length - 1 && (
                  <div className="flex items-center justify-center py-1 lg:py-0 lg:px-1 shrink-0">
                    <motion.div
                      animate={{ x: [0, 4, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <ArrowRight className="w-4 h-4 text-blue-600 rotate-90 lg:rotate-0" />
                    </motion.div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Simulation Timeline (if active) */}
      {simulationActive && simulationTimeline.length > 0 && (
        <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-5">
          <h3 className="font-display font-semibold text-slate-900 text-sm mb-3">
            Autonomous Flood Simulation Event Sequence
          </h3>
          <div className="space-y-2">
            {simulationTimeline.map((step) => (
              <div
                key={step.step}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-blue-700">0{step.step}</span>
                  <div>
                    <span className="font-semibold text-slate-900">{step.title}</span>
                    <span className="text-slate-500"> · {step.agentName}</span>
                    <p className="text-slate-600 mt-0.5">{step.detail}</p>
                  </div>
                </div>
                <span className="font-mono text-slate-400 shrink-0">
                  {new Date(step.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Agent Detail & All 5 Agents Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-4">
          {agents.map((ag) => {
            const statusColor =
              ag.status === 'Alert'
                ? 'text-red-700'
                : ag.status === 'Processing'
                  ? 'text-amber-700'
                  : ag.status === 'Completed'
                    ? 'text-green-700'
                    : 'text-blue-700';

            return (
              <div
                key={ag.id}
                onClick={() => setSelectedAgentId(ag.id)}
                className={`bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
                  ag.id === selectedAgentId
                    ? 'border-blue-600'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                      {AGENT_ICONS[ag.id]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className={`font-semibold ${statusColor}`}>{ag.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          Updated{' '}
                          {new Date(ag.lastUpdated).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-slate-900 text-base">
                        {ag.name}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">{ag.responsibility}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Current Task</span>
                    <span className="font-medium text-slate-900">{ag.currentTask}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Latest Decision</span>
                    <span className="font-medium text-slate-900">{ag.latestDecision}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Agent Activity History Drawer */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 h-fit sticky top-24">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200">
            {AGENT_ICONS[selectedAgent.id]}
            <div>
              <h3 className="font-display font-bold text-slate-900 text-base">
                {selectedAgent.name} History
              </h3>
              <p className="text-xs text-slate-500">
                Cross-agent handoffs &amp; operational decision log
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {selectedAgent.history.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span
                    className={`font-semibold ${
                      entry.severity === 'critical'
                        ? 'text-red-700'
                        : entry.severity === 'warning'
                          ? 'text-amber-700'
                          : entry.severity === 'success'
                            ? 'text-green-700'
                            : 'text-blue-700'
                    }`}
                  >
                    {entry.severity.toUpperCase()}
                  </span>
                  <span className="font-mono">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-800 leading-relaxed">{entry.message}</p>
                {entry.influencedAgent && (
                  <p className="text-blue-700 font-medium">
                    Handoff &rarr; {agents.find((a) => a.id === entry.influencedAgent)?.name}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
