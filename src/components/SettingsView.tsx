import React, { useEffect, useState } from 'react';
import { MODEL_MODES } from '../data/seedData';
import { UserSettings } from '../types';

type SettingsSectionId =
  | 'general'
  | 'appearance'
  | 'models'
  | 'personalization'
  | 'memory'
  | 'voice'
  | 'privacy'
  | 'api'
  | 'usage'
  | 'security';

interface SettingsViewProps {
  settings: UserSettings;
  stats: {
    conversations: number;
    messages: number;
    memories: number;
    projects: number;
    artifacts: number;
  };
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onOpenMemoryPage: () => void;
  onExportWorkspace: () => void;
  onClearChats: () => void;
  onResetWorkspace: () => void;
}

const SETTINGS_SECTIONS: Array<{ id: SettingsSectionId; label: string; icon: string }> = [
  { id: 'general', label: 'General', icon: 'tune' },
  { id: 'appearance', label: 'Appearance', icon: 'dark_mode' },
  { id: 'models', label: 'AI Models', icon: 'neurology' },
  { id: 'personalization', label: 'Personalization', icon: 'person_edit' },
  { id: 'memory', label: 'Memory', icon: 'memory' },
  { id: 'voice', label: 'Voice', icon: 'graphic_eq' },
  { id: 'privacy', label: 'Data & Privacy', icon: 'database' },
  { id: 'api', label: 'API Configuration', icon: 'hub' },
  { id: 'usage', label: 'Usage', icon: 'analytics' },
  { id: 'security', label: 'Security', icon: 'shield' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  stats,
  onUpdateSettings,
  onOpenMemoryPage,
  onExportWorkspace,
  onClearChats,
  onResetWorkspace,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsSectionId>('general');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [healthStatus, setHealthStatus] = useState<{
    checked: boolean;
    ok: boolean;
    configured: boolean;
    model?: string;
  }>({ checked: false, ok: false, configured: false });

  useEffect(() => {
    if (activeTab !== 'api') return;
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) =>
        setHealthStatus({
          checked: true,
          ok: Boolean(data.ok),
          configured: Boolean(data.configured),
          model: data.model,
        })
      )
      .catch(() =>
        setHealthStatus({ checked: true, ok: false, configured: false })
      );
  }, [activeTab]);

  const ToggleRow: React.FC<{
    title: string;
    description: string;
    checked: boolean;
    onToggle: () => void;
  }> = ({ title, description, checked, onToggle }) => (
    <div className="py-3 border-t border-outline-variant/50 first:border-t-0 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
      <div>
        <div className="font-label text-sm font-medium text-on-surface">{title}</div>
        <div className="text-xs text-on-surface-variant mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-primary-container' : 'bg-surface-container-highest'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-on-primary-container transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
          Settings
        </h1>
        <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
          Configure workspace behavior, models, personalization, voice, and privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Settings Section Nav */}
        <nav
          aria-label="Settings sections"
          className="md:col-span-4 lg:col-span-3 flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0"
        >
          {SETTINGS_SECTIONS.map((sec) => {
            const active = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveTab(sec.id)}
                className={`inline-flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-surface-container text-on-surface border border-outline-variant'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[18px] shrink-0 ${
                    active ? 'text-primary' : ''
                  }`}
                  aria-hidden="true"
                >
                  {sec.icon}
                </span>
                <span>{sec.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Settings Panel */}
        <div className="md:col-span-8 lg:col-span-9 flex flex-col gap-4">
          {activeTab === 'general' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">General</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="set-name" className="font-label text-xs text-on-surface-variant">
                    Display Name
                  </label>
                  <input
                    id="set-name"
                    type="text"
                    value={settings.userName}
                    onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                    className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="set-email" className="font-label text-xs text-on-surface-variant">
                    Workspace Email
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    value={settings.userEmail}
                    onChange={(e) => onUpdateSettings({ userEmail: e.target.value })}
                    className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5 max-w-xs">
                <label htmlFor="set-lang" className="font-label text-xs text-on-surface-variant">
                  Interface Language
                </label>
                <select
                  id="set-lang"
                  value={settings.language}
                  onChange={(e) => onUpdateSettings({ language: e.target.value })}
                  className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  <option>English (US)</option>
                  <option>English (UK)</option>
                  <option>Japanese</option>
                  <option>German</option>
                  <option>Spanish</option>
                </select>
              </div>
            </section>
          )}

          {activeTab === 'appearance' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">Appearance</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { id: 'charcoal', label: 'Deep Charcoal', desc: 'Balanced #131316 neutral surface' },
                    { id: 'obsidian', label: 'Obsidian Black', desc: 'High-contrast #0E0E11 canvas' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ themeContrast: opt.id })}
                    className={`p-3.5 rounded-lg border text-left transition-colors ${
                      settings.themeContrast === opt.id
                        ? 'bg-surface-container-high border-primary text-on-surface'
                        : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    <div className="font-label text-sm font-medium text-on-surface">{opt.label}</div>
                    <div className="text-xs text-on-surface-variant mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs text-on-surface-variant">Conversation Text Size</span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'default', label: 'Default (16px)' },
                      { id: 'comfortable', label: 'Comfortable (17px)' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onUpdateSettings({ fontSize: sz.id })}
                      className={`px-3.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                        settings.fontSize === sz.id
                          ? 'bg-surface-container-high border-primary text-on-surface'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>
              <ToggleRow
                title="Compact message spacing"
                description="Reduce vertical spacing between turns in dense technical threads."
                checked={settings.compactMode}
                onToggle={() => onUpdateSettings({ compactMode: !settings.compactMode })}
              />
            </section>
          )}

          {activeTab === 'models' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">AI Models</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MODEL_MODES.map((mode) => {
                  const active = settings.defaultModelMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onUpdateSettings({ defaultModelMode: mode.id })}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? 'bg-surface-container-high border-primary text-on-surface'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-label text-sm font-medium text-on-surface">
                          {mode.label}
                        </span>
                        <span className="font-mono text-[11px] text-secondary">{mode.category}</span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1">{mode.description}</p>
                    </button>
                  );
                })}
              </div>
              <ToggleRow
                title="Stream responses incrementally"
                description="Display tokens live as they arrive from the server."
                checked={settings.streamResponses}
                onToggle={() => onUpdateSettings({ streamResponses: !settings.streamResponses })}
              />
              <ToggleRow
                title="Show reasoning trace"
                description="Display expandable step-by-step thinking summaries when provided."
                checked={settings.showReasoningTrace}
                onToggle={() =>
                  onUpdateSettings({ showReasoningTrace: !settings.showReasoningTrace })
                }
              />
            </section>
          )}

          {activeTab === 'personalization' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">
                Personalization
              </h2>
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs text-on-surface-variant">Response Tone</span>
                <div className="flex flex-wrap gap-2">
                  {(['concise', 'balanced', 'detailed'] as const).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => onUpdateSettings({ responseTone: tone })}
                      className={`px-3.5 py-1.5 rounded-md border text-xs font-medium capitalize transition-colors ${
                        settings.responseTone === tone
                          ? 'bg-surface-container-high border-primary text-on-surface'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="custom-instr" className="font-label text-xs text-on-surface-variant">
                  Custom Instructions
                </label>
                <textarea
                  id="custom-instr"
                  rows={4}
                  value={settings.customInstructions}
                  onChange={(e) => onUpdateSettings({ customInstructions: e.target.value })}
                  placeholder="Describe how you would like NEXUS AI to format code, cite sources, or frame technical trade-offs..."
                  className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary resize-y"
                />
              </div>
            </section>
          )}

          {activeTab === 'memory' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-base font-semibold text-on-surface">Memory</h2>
                <button
                  type="button"
                  onClick={onOpenMemoryPage}
                  className="px-3 py-1.5 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                >
                  Open Memory Manager
                </button>
              </div>
              <ToggleRow
                title="Enable persistent memory"
                description="Include active personal context and saved facts in new conversations."
                checked={settings.memoryEnabled}
                onToggle={() => onUpdateSettings({ memoryEnabled: !settings.memoryEnabled })}
              />
              <ToggleRow
                title="Suggest fact extraction"
                description="Highlight key architectural decisions for saving to Long-Term Memory."
                checked={settings.autoSaveFacts}
                onToggle={() => onUpdateSettings({ autoSaveFacts: !settings.autoSaveFacts })}
              />
            </section>
          )}

          {activeTab === 'voice' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">Voice</h2>
              <ToggleRow
                title="Speak replies aloud in Voice Mode"
                description="Use browser speech synthesis to read NEXUS AI responses during voice sessions."
                checked={settings.voiceAutoSpeak}
                onToggle={() => onUpdateSettings({ voiceAutoSpeak: !settings.voiceAutoSpeak })}
              />
              <div className="flex flex-col gap-1.5 max-w-xs pt-2">
                <div className="flex items-center justify-between text-xs text-on-surface-variant">
                  <span>Speech Playback Speed</span>
                  <span className="font-mono tabular-nums">{settings.voiceRate.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.4"
                  step="0.1"
                  value={settings.voiceRate}
                  onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
                  className="accent-primary"
                />
              </div>
            </section>
          )}

          {activeTab === 'privacy' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">
                Data &amp; Privacy
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Conversations, projects, memories, and saved artifacts are stored locally in your browser and optionally synced to your signed-in Google account. Server inference calls run with stateless storage disabled (`store: false`).
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onExportWorkspace}
                  className="px-3.5 py-2 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                >
                  Export All Workspace JSON
                </button>
                {confirmClear ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-error-container/40 border border-error/40">
                    <span className="text-xs text-on-error-container">Clear all conversations?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClear(false);
                        onClearChats();
                      }}
                      className="px-2.5 py-1 rounded bg-error text-on-error text-xs font-medium hover:opacity-90"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-1 text-xs text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="px-3.5 py-2 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-error hover:bg-error-container/40 transition-colors"
                  >
                    Clear Chat History
                  </button>
                )}
              </div>
            </section>
          )}

          {activeTab === 'api' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">
                API Configuration &amp; Runtime
              </h2>
              <p className="text-sm text-on-surface-variant">
                Server-side Gemini SDK endpoints are managed securely through environment secrets in the platform settings panel.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant">
                  <div className="text-xs text-on-surface-variant">Inference Proxy</div>
                  <div className="font-mono text-sm text-on-surface mt-1">/api/chat</div>
                  <div className="text-xs text-secondary mt-1">
                    {healthStatus.checked
                      ? healthStatus.ok
                        ? 'Server reachable'
                        : 'Server unreachable'
                      : 'Checking…'}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant">
                  <div className="text-xs text-on-surface-variant">Active Backend Model</div>
                  <div className="font-mono text-sm text-on-surface mt-1">
                    {healthStatus.model || 'gemini-4-hydrogen'}
                  </div>
                  <div className="text-xs text-on-surface-variant mt-1">
                    {healthStatus.checked
                      ? healthStatus.configured
                        ? 'API credentials active'
                        : 'Credentials managed via Settings > Secrets'
                      : 'Checking…'}
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'usage' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">
                Workspace Activity
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Conversations', value: stats.conversations },
                  { label: 'Total Messages', value: stats.messages },
                  { label: 'Saved Memories', value: stats.memories },
                  { label: 'Projects', value: stats.projects },
                  { label: 'Workspace Artifacts', value: stats.artifacts },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant"
                  >
                    <div className="text-xs text-on-surface-variant">{metric.label}</div>
                    <div className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'security' && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4">
              <h2 className="font-title text-base font-semibold text-on-surface">Security &amp; Safety</h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                All Gemini API requests execute exclusively on the server backend with strict input validation and sliding-window rate limits. Prompt boundaries isolate user memories and attached files from core safety instructions, external citations and SVGs are sanitized before rendering, and JavaScript snippets execute inside a network-isolated Web Worker sandbox.
              </p>
              <div>
                {confirmReset ? (
                  <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-md bg-error-container/40 border border-error/40">
                    <span className="text-xs text-on-error-container">
                      Restore starter workspace and erase local changes?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetWorkspace();
                      }}
                      className="px-3 py-1 rounded bg-error text-on-error text-xs font-medium hover:opacity-90"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-1 text-xs text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-4 py-2 rounded-md bg-error-container/50 border border-error/40 text-xs font-medium text-error hover:bg-error-container transition-colors"
                  >
                    Reset All Local Workspace Data
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
