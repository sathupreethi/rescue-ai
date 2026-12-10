import React, { useState } from 'react';
import {
  Bot,
  Send,
  FileText,
  AlertCircle,
  Cpu,
  ShieldCheck,
  Clock,
  Truck,
  Warehouse,
} from 'lucide-react';
import type { ActionPlanReport } from '../types/rescue';
import { api } from '../services/api';

interface CommandCenterSectionProps {
  geminiConfigured: boolean;
}

interface ChatEntry {
  id: string;
  question: string;
  answer: string;
  mode: 'live-gemini' | 'rule-based-simulation';
  timestamp: string;
}

const SAMPLE_PROMPTS = [
  'Which region needs emergency supplies most urgently?',
  'Where is drinking water running low?',
  'Which vehicles are available?',
  'Which delivery routes are currently unsafe?',
  'How should we distribute supplies during the current emergency?',
];

export const CommandCenterSection: React.FC<CommandCenterSectionProps> = ({
  geminiConfigured,
}) => {
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<{ message: string; lastQuery: string } | null>(null);
  const [history, setHistory] = useState<ChatEntry[]>([]);

  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [actionPlan, setActionPlan] = useState<ActionPlanReport | null>(null);

  const submitQuestion = async (questionText: string, forceSimulation = false) => {
    const clean = questionText.trim();
    if (!clean) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await api.askCommandCenter(clean, forceSimulation);
      setHistory((prev) => [
        {
          id: `Q-${Date.now()}`,
          question: clean,
          answer: res.answer,
          mode: res.mode,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev,
      ]);
      setQuery('');
    } catch (err) {
      setAskError({
        message: err instanceof Error ? err.message : 'Unable to reach Gemini Command API.',
        lastQuery: clean,
      });
    } finally {
      setAsking(false);
    }
  };

  const handleGeneratePlan = async (forceSimulation = false) => {
    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await api.generateActionPlan(forceSimulation);
      setActionPlan(res.plan);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : 'Unable to generate action plan via Gemini API.'
      );
    } finally {
      setPlanLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Connectivity Transparency */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            AI Emergency Command Center
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Query live multi-agent intelligence and generate synchronized 7-part response plans.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-600 flex items-center gap-2 shrink-0">
          <Cpu className="w-4 h-4 text-blue-700" />
          <span>
            Engine:{' '}
            {geminiConfigured
              ? 'Server-side Gemini AI Ready'
              : 'No GEMINI_API_KEY detected (Rule-Based Simulation Available)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Interactive Q&A Console */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <Bot className="w-5 h-5 text-blue-700" />
            <h3 className="font-display font-semibold text-slate-900 text-base">
              Operational Intelligence Query
            </h3>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={asking}
                onClick={() => submitQuestion(prompt, !geminiConfigured)}
                className="text-left text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-slate-700 transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(query, false);
            }}
            className="flex gap-2 mb-4"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about urgent regions, water shortages, vehicles, or safe routes..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking || !query.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{asking ? 'Analyzing...' : 'Ask AI'}</span>
            </button>
          </form>

          {askError && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-slate-800 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-900">Live Gemini API Unavailable</p>
                  <p className="text-amber-800 mt-0.5">{askError.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => submitQuestion(askError.lastQuery, true)}
                className="px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
              >
                Run Rule-Based Simulation Instead
              </button>
            </div>
          )}

          {/* Conversation History */}
          <div className="flex-1 space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {history.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
                Select a prompt above or enter an operational question to query live platform data.
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">{item.question}</span>
                    <span className="font-mono shrink-0 ml-2">{item.timestamp}</span>
                  </div>
                  <div className="text-xs font-medium text-blue-700">
                    {item.mode === 'live-gemini'
                      ? 'Live Gemini AI Response'
                      : 'Simulated Rule-Based AI Response (Local Engine)'}
                  </div>
                  <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {item.answer}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: 7-Part Emergency Action Plan */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-700" />
              <h3 className="font-display font-semibold text-slate-900 text-base">
                Synchronized Emergency Action Plan
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={planLoading}
                onClick={() => handleGeneratePlan(!geminiConfigured)}
                className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {planLoading ? 'Generating Plan...' : 'Generate Action Plan'}
              </button>
              {geminiConfigured && (
                <button
                  type="button"
                  disabled={planLoading}
                  onClick={() => handleGeneratePlan(true)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Simulated Plan
                </button>
              )}
            </div>
          </div>

          {planError && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-slate-800 space-y-2">
              <p className="font-semibold text-amber-900">Live Gemini Plan Failed: {planError}</p>
              <button
                type="button"
                onClick={() => handleGeneratePlan(true)}
                className="px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
              >
                Generate Simulated Rule-Based Plan
              </button>
            </div>
          )}

          {!actionPlan ? (
            <div className="flex-1 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center">
              <FileText className="w-8 h-8 text-slate-400 mb-2" />
              <p className="font-display font-semibold text-sm text-slate-800">
                7-Part Operational Response Plan
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Click Generate Action Plan to synthesize situation summary, priority regions,
                supply needs, suppliers, vehicle assignments, safe routes, and ETAs.
              </p>
            </div>
          ) : (
            <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1 text-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-100">
                <span className="font-semibold text-blue-700">
                  {actionPlan.mode === 'live-gemini'
                    ? 'Source: Live Gemini AI'
                    : 'Source: Simulated Rule-Based Engine'}
                </span>
                <span className="font-mono">
                  {new Date(actionPlan.generatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {/* 1. Situation Summary */}
              <div>
                <h4 className="font-display font-semibold text-slate-900 text-xs uppercase tracking-wide text-slate-500 mb-1">
                  1. Emergency Situation Summary
                </h4>
                <p className="text-slate-700 leading-relaxed">{actionPlan.situationSummary}</p>
              </div>

              {/* 2. Highest-Priority Regions */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  2. Highest-Priority Affected Regions
                </h4>
                <div className="space-y-2">
                  {actionPlan.highestPriorityRegions.map((reg) => (
                    <div
                      key={reg.region}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-900">
                        <span>{reg.region}</span>
                        <span
                          className={
                            reg.severity === 'Critical' ? 'text-red-700' : 'text-amber-700'
                          }
                        >
                          {reg.severity} · {reg.affectedPopulation.toLocaleString()} pop
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">{reg.rationale}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Required Supplies */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  3. Required Supplies
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {actionPlan.requiredSupplies.map((req) => (
                    <div
                      key={req.category}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">{req.category}</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {req.quantityNeeded.toLocaleString()} ({req.urgency})
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. Recommended Suppliers */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  4. Recommended Suppliers
                </h4>
                <div className="space-y-1.5">
                  {actionPlan.recommendedSuppliers.map((sup) => (
                    <div
                      key={sup.warehouseName}
                      className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Warehouse className="w-3.5 h-3.5 text-blue-700" />
                        {sup.supplierName} ({sup.warehouseName})
                      </span>
                      <span className="text-slate-600">{sup.readiness}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. Vehicle Assignments */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  5. Vehicle Assignments
                </h4>
                <div className="space-y-1.5">
                  {actionPlan.vehicleAssignments.map((va, idx) => (
                    <div
                      key={`${va.vehicleId}-${idx}`}
                      className="flex items-center justify-between text-xs rounded-md bg-slate-50 px-2.5 py-1.5"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Truck className="w-3.5 h-3.5 text-teal-700" />
                        {va.vehicleId} &rarr; {va.destination}
                      </span>
                      <span className="text-slate-600">
                        {va.cargo} · {va.routeName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 6. Safe Delivery Recommendations */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  6. Safe Delivery Recommendations
                </h4>
                <ul className="space-y-1 text-xs text-slate-700">
                  {actionPlan.safeDeliveryRecommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-green-700 mt-0.5 shrink-0" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 7. Expected Delivery Timelines */}
              <div>
                <h4 className="font-display font-semibold text-xs uppercase tracking-wide text-slate-500 mb-1.5">
                  7. Expected Delivery Timelines
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {actionPlan.expectedTimelines.map((tl) => (
                    <div
                      key={tl.orderId}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-700" />
                        <span className="font-mono font-semibold">{tl.orderId}</span>
                        <span className="text-slate-600">{tl.destination}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {tl.etaMinutes}m ({tl.routeStatus})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
