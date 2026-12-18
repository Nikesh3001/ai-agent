import React, { useRef, useState } from 'react';
import { AgentRun, AgentStep } from '../types';
import { toSafeHttpUrl } from '../utils/security';
import { MarkdownRenderer } from './MarkdownRenderer';

interface AgentModeViewProps {
  runs: AgentRun[];
  initialGoal?: string;
  onSaveRun: (run: AgentRun) => void;
  onSendToChat: (title: string, content: string) => void;
  onSaveToWorkspace: (title: string, content: string) => void;
}

const EXAMPLE_GOALS = [
  'Audit our consistent hashing ring for failover edge cases and propose a 100K-key benchmark.',
  'Research embedded SQLite vector indexes vs dedicated vector databases and draft an architectural recommendation.',
  'Design an adaptive ingress load-shedding strategy with circuit breakers for Q4 peak traffic.',
];

export const AgentModeView: React.FC<AgentModeViewProps> = ({
  runs,
  initialGoal = '',
  onSaveRun,
  onSendToChat,
  onSaveToWorkspace,
}) => {
  const [goalInput, setGoalInput] = useState(initialGoal);
  const [activeRun, setActiveRun] = useState<AgentRun | null>(runs[0] ?? null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pausedRef = useRef(false);
  const stoppedRef = useRef(false);
  const runEpochRef = useRef(0);
  const goalInputRef = useRef<HTMLTextAreaElement>(null);

  const updateRunState = (updater: (curr: AgentRun) => AgentRun) => {
    setActiveRun((prev) => {
      if (!prev) return prev;
      const updated = updater(prev);
      onSaveRun(updated);
      return updated;
    });
  };

  const executeFromIndex = async (runSnapshot: AgentRun, startIndex: number) => {
    const epoch = runEpochRef.current;
    let workingRun = runSnapshot;

    for (let i = startIndex; i < workingRun.steps.length; i++) {
      if (epoch !== runEpochRef.current) return;
      if (stoppedRef.current) {
        workingRun = { ...workingRun, status: 'stopped' };
        setActiveRun(workingRun);
        onSaveRun(workingRun);
        return;
      }

      if (pausedRef.current) {
        workingRun = { ...workingRun, status: 'paused' };
        setActiveRun(workingRun);
        onSaveRun(workingRun);
        return;
      }

      const step = workingRun.steps[i];
      if (step.status === 'completed' || step.status === 'skipped') {
        continue;
      }

      // Check approval gate before running if marked requiresApproval and not yet approved
      if (step.requiresApproval && step.status === 'pending') {
        const waitingSteps = workingRun.steps.map((s, idx) =>
          idx === i ? { ...s, status: 'awaiting_approval' as const } : s
        );
        workingRun = {
          ...workingRun,
          status: 'awaiting_approval',
          steps: waitingSteps,
        };
        setActiveRun(workingRun);
        onSaveRun(workingRun);
        return;
      }

      // Mark step running
      const runningSteps = workingRun.steps.map((s, idx) =>
        idx === i ? { ...s, status: 'running' as const } : s
      );
      workingRun = { ...workingRun, status: 'running', steps: runningSteps };
      setActiveRun(workingRun);
      onSaveRun(workingRun);

      const priorOutputs = workingRun.steps
        .slice(0, i)
        .filter((s) => s.status === 'completed' && s.output)
        .map((s) => ({ title: s.title, output: s.output || '' }));

      try {
        const res = await fetch('/api/agent/step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal: workingRun.goal,
            step: { title: step.title, description: step.description, tool: step.tool },
            priorOutputs,
          }),
        });
        const data = await res.json();
        if (epoch !== runEpochRef.current) return;
        if (!res.ok) {
          throw new Error(data.error || 'Step execution failed.');
        }

        const doneSteps = workingRun.steps.map((s, idx) =>
          idx === i
            ? {
                ...s,
                status: 'completed' as const,
                output: data.output || '',
                attempts: typeof data.attempts === 'number' ? data.attempts : 1,
                citations: Array.isArray(data.citations) && data.citations.length > 0 ? data.citations : undefined,
              }
            : s
        );
        workingRun = { ...workingRun, steps: doneSteps };
        setActiveRun(workingRun);
        onSaveRun(workingRun);
      } catch (err: any) {
        const failedSteps = workingRun.steps.map((s, idx) =>
          idx === i ? { ...s, status: 'failed' as const, output: err?.message || 'Execution error' } : s
        );
        workingRun = { ...workingRun, status: 'stopped', steps: failedSteps };
        setActiveRun(workingRun);
        onSaveRun(workingRun);
        setErrorMsg(err?.message || 'Step failed.');
        return;
      }
    }

    const compiledSummary = workingRun.steps
      .filter((s) => s.status === 'completed' && s.output)
      .map((s, idx) => `## ${idx + 1}. ${s.title}\n\n${s.output}`)
      .join('\n\n---\n\n');

    workingRun = {
      ...workingRun,
      status: 'completed',
      finalSummary: compiledSummary,
    };
    setActiveRun(workingRun);
    onSaveRun(workingRun);
  };

  const handleStartAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const goal = goalInput.trim();
    if (!goal) return;

    runEpochRef.current += 1;
    const epoch = runEpochRef.current;
    setErrorMsg(null);
    pausedRef.current = false;
    stoppedRef.current = false;

    const newRun: AgentRun = {
      id: `agent-${Date.now()}`,
      goal,
      status: 'planning',
      steps: [],
      createdAt: Date.now(),
    };
    setActiveRun(newRun);

    try {
      const res = await fetch('/api/agent/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal }),
      });
      const data = await res.json();
      if (epoch !== runEpochRef.current) return;
      if (!res.ok) throw new Error(data.error || 'Failed to plan task.');

      const plannedSteps: AgentStep[] = (data.steps || []).map((s: any, idx: number) => ({
        id: `step-${idx + 1}`,
        title: s.title || `Step ${idx + 1}`,
        description: s.description || '',
        tool: s.tool || 'Analysis',
        requiresApproval: Boolean(s.requiresApproval),
        status: 'pending',
      }));

      const plannedRun: AgentRun = {
        ...newRun,
        status: 'running',
        steps: plannedSteps,
      };
      setActiveRun(plannedRun);
      onSaveRun(plannedRun);

      await executeFromIndex(plannedRun, 0);
    } catch (err: any) {
      if (epoch !== runEpochRef.current) return;
      setErrorMsg(err?.message || 'Unable to create agent execution plan.');
      setActiveRun({ ...newRun, status: 'stopped' });
    }
  };

  const handleApproveStep = async (stepIndex: number) => {
    if (!activeRun) return;
    pausedRef.current = false;
    stoppedRef.current = false;

    const updatedSteps = activeRun.steps.map((s, idx) =>
      idx === stepIndex ? { ...s, requiresApproval: false, status: 'pending' as const } : s
    );
    const resumedRun: AgentRun = { ...activeRun, status: 'running', steps: updatedSteps };
    setActiveRun(resumedRun);
    await executeFromIndex(resumedRun, stepIndex);
  };

  const handleSkipStep = async (stepIndex: number) => {
    if (!activeRun) return;
    pausedRef.current = false;
    stoppedRef.current = false;

    const updatedSteps = activeRun.steps.map((s, idx) =>
      idx === stepIndex ? { ...s, status: 'skipped' as const } : s
    );
    const resumedRun: AgentRun = { ...activeRun, status: 'running', steps: updatedSteps };
    setActiveRun(resumedRun);
    await executeFromIndex(resumedRun, stepIndex + 1);
  };

  const handlePause = () => {
    pausedRef.current = true;
    updateRunState((r) => ({ ...r, status: 'paused' }));
  };

  const handleResume = async () => {
    if (!activeRun) return;
    pausedRef.current = false;
    stoppedRef.current = false;
    const nextIdx = activeRun.steps.findIndex((s) => s.status === 'pending');
    if (nextIdx === -1) return;
    const resumed: AgentRun = { ...activeRun, status: 'running' };
    setActiveRun(resumed);
    await executeFromIndex(resumed, nextIdx);
  };

  const handleRetryStep = async (stepIndex: number) => {
    if (!activeRun) return;
    setErrorMsg(null);
    pausedRef.current = false;
    stoppedRef.current = false;
    const updatedSteps = activeRun.steps.map((s, idx) =>
      idx === stepIndex ? { ...s, status: 'pending' as const, output: undefined } : s
    );
    const resumedRun: AgentRun = { ...activeRun, status: 'running', steps: updatedSteps };
    setActiveRun(resumedRun);
    onSaveRun(resumedRun);
    await executeFromIndex(resumedRun, stepIndex);
  };

  const handleNewTask = () => {
    runEpochRef.current += 1;
    stoppedRef.current = true;
    pausedRef.current = false;
    setErrorMsg(null);
    setActiveRun(null);
    setGoalInput('');
    setTimeout(() => goalInputRef.current?.focus(), 20);
  };

  const handleStop = () => {
    stoppedRef.current = true;
    updateRunState((r) => ({ ...r, status: 'stopped' }));
  };

  const completedCount =
    activeRun?.steps.filter((s) => s.status === 'completed' || s.status === 'skipped').length ?? 0;
  const totalSteps = activeRun?.steps.length ?? 0;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
            AI Agent Mode
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
            Plan, verify, and execute multi-step tasks with tool orchestration and approval gates.
          </p>
        </div>

        {runs.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="agent-history-select" className="sr-only">
              Previous agent runs
            </label>
            <select
              id="agent-history-select"
              value={activeRun?.id || ''}
              onChange={(e) => {
                const found = runs.find((r) => r.id === e.target.value);
                if (found) {
                  setErrorMsg(null);
                  setActiveRun(found);
                }
              }}
              className="px-3 py-1.5 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface focus:outline-none focus:border-primary max-w-[240px]"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.goal.slice(0, 42)}
                </option>
              ))}
            </select>
            {activeRun && (
              <button
                type="button"
                onClick={handleNewTask}
                className="px-3 py-1.5 rounded-md bg-surface-container border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors whitespace-nowrap"
              >
                New Task
              </button>
            )}
          </div>
        )}
      </div>

      {/* Task Input */}
      <form
        onSubmit={handleStartAgent}
        className="p-4 sm:p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-3"
      >
        <label htmlFor="agent-goal" className="font-label text-xs font-medium text-on-surface-variant">
          Task Objective
        </label>
        <textarea
          ref={goalInputRef}
          id="agent-goal"
          rows={2}
          value={goalInput}
          onChange={(e) => setGoalInput(e.target.value)}
          placeholder="Describe a multi-step engineering, research, or analysis task for the agent..."
          className="w-full resize-y bg-surface-container-low rounded-lg border border-outline-variant p-3 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {EXAMPLE_GOALS.map((example, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setGoalInput(example)}
                className="text-xs text-on-surface-variant hover:text-primary transition-colors text-left truncate max-w-[230px]"
              >
                Example {idx + 1}: {example.slice(0, 32)}…
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={!goalInput.trim() || activeRun?.status === 'planning' || activeRun?.status === 'running'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary disabled:opacity-50 font-label text-sm font-medium transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              smart_toy
            </span>
            <span>
              {activeRun?.status === 'planning' ? 'Planning…' : 'Launch Agent'}
            </span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-lg bg-error-container/50 border border-error/40 text-sm text-on-error-container flex items-start gap-2">
          <span className="material-symbols-outlined text-base text-error mt-0.5" aria-hidden="true">
            error
          </span>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Active Run Execution Timeline */}
      {activeRun && (
        <div className="flex flex-col gap-5">
          {/* Status & Controls Bar */}
          <div className="p-4 sm:p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                  <span className="font-mono uppercase tracking-wider text-secondary">
                    {activeRun.status.replace('_', ' ')}
                  </span>
                  {totalSteps > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {completedCount} / {totalSteps} steps ({progressPct}%)
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-title text-base font-semibold text-on-surface mt-1">
                  {activeRun.goal}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeRun.status === 'running' && (
                  <button
                    type="button"
                    onClick={handlePause}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      pause
                    </span>
                    <span>Pause</span>
                  </button>
                )}

                {activeRun.status === 'paused' && (
                  <button
                    type="button"
                    onClick={handleResume}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      play_arrow
                    </span>
                    <span>Resume</span>
                  </button>
                )}

                {(activeRun.status === 'running' ||
                  activeRun.status === 'paused' ||
                  activeRun.status === 'awaiting_approval') && (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-error-container/50 border border-error/40 text-xs font-medium text-error hover:bg-error-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      stop
                    </span>
                    <span>Stop</span>
                  </button>
                )}
              </div>
            </div>

            {totalSteps > 0 && (
              <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Step-by-Step Timeline */}
          {activeRun.status === 'planning' ? (
            <div className="p-6 rounded-xl bg-surface-container border border-outline-variant flex items-center gap-3 text-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-xl text-primary animate-spin" aria-hidden="true">
                progress_activity
              </span>
              <span>Generating structured multi-step execution plan…</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeRun.steps.map((step, idx) => {
                const isRunning = step.status === 'running';
                const isAwaiting = step.status === 'awaiting_approval';
                const isDone = step.status === 'completed';

                return (
                  <div
                    key={step.id}
                    className={`p-4 sm:p-5 rounded-xl border transition-colors flex flex-col gap-3 ${
                      isRunning || isAwaiting
                        ? 'bg-surface-container-high border-primary'
                        : 'bg-surface-container border-outline-variant'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-mono ${
                            isDone
                              ? 'bg-success-container text-success'
                              : isRunning
                              ? 'bg-primary-container text-on-primary-container'
                              : isAwaiting
                              ? 'bg-warning-container text-warning'
                              : step.status === 'failed'
                              ? 'bg-error-container text-error'
                              : 'bg-surface-container-highest text-on-surface-variant'
                          }`}
                        >
                          {isDone ? (
                            <span className="material-symbols-outlined text-base" aria-hidden="true">
                              check
                            </span>
                          ) : isRunning ? (
                            <span className="material-symbols-outlined text-base animate-spin" aria-hidden="true">
                              progress_activity
                            </span>
                          ) : (
                            idx + 1
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-title text-sm font-semibold text-on-surface">
                              {step.title}
                            </h3>
                            <span className="text-xs text-on-surface-variant" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-xs text-secondary">{step.tool}</span>
                          </div>
                          <p className="text-sm text-on-surface-variant mt-0.5">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {step.attempts && step.attempts > 1 && (
                          <span className="font-mono text-[11px] text-secondary tabular-nums">
                            {step.attempts} attempts
                          </span>
                        )}
                        {step.status === 'failed' && (
                          <button
                            type="button"
                            onClick={() => handleRetryStep(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors"
                          >
                            <span className="material-symbols-outlined text-sm" aria-hidden="true">
                              refresh
                            </span>
                            <span>Retry</span>
                          </button>
                        )}
                        <span className="font-mono text-xs text-on-surface-variant capitalize">
                          {step.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Approval Gate */}
                    {isAwaiting && (
                      <div className="p-3.5 rounded-lg bg-warning-container/30 border border-warning/40 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-on-warning-container">
                          <span className="material-symbols-outlined text-base text-warning" aria-hidden="true">
                            verified_user
                          </span>
                          <span>
                            Approval required before executing this step.
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSkipStep(idx)}
                            className="px-3 py-1.5 rounded-md bg-surface-container border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                          >
                            Skip Step
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproveStep(idx)}
                            className="px-3.5 py-1.5 rounded-md bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors"
                          >
                            Approve &amp; Continue
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Step Output Preview */}
                    {step.output && (
                      <div className="pt-3 border-t border-outline-variant/60 flex flex-col gap-3">
                        <MarkdownRenderer content={step.output} />
                        {step.citations && step.citations.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="font-label text-xs text-on-surface-variant">Sources:</span>
                            {step.citations.map((src, cIdx) => {
                              const safeHref = toSafeHttpUrl(src.url);
                              if (!safeHref) return null;
                              let label = src.title || safeHref;
                              try {
                                if (!src.title) label = new URL(safeHref).hostname.replace(/^www\./, '');
                              } catch {
                                // ignore
                              }
                              return (
                                <a
                                  key={cIdx}
                                  href={safeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-low border border-outline-variant text-xs text-secondary hover:text-on-surface max-w-[220px] truncate"
                                >
                                  <span className="truncate">{label}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Final Deliverables Actions */}
          {activeRun.status === 'completed' && activeRun.finalSummary && (
            <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-on-surface">
                <span className="material-symbols-outlined text-lg text-success" aria-hidden="true">
                  task_alt
                </span>
                <span>All agent steps completed.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSaveToWorkspace(activeRun.goal.slice(0, 48), activeRun.finalSummary || '')}
                  className="px-3.5 py-2 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                >
                  Save to Workspace
                </button>
                <button
                  type="button"
                  onClick={() => onSendToChat(activeRun.goal, activeRun.finalSummary || '')}
                  className="px-3.5 py-2 rounded-md bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors"
                >
                  Continue in Chat
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
