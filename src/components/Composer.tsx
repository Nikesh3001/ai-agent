import React, { useEffect, useRef, useState } from 'react';
import { AI_TOOLS, MODEL_MODES } from '../data/seedData';
import { AttachmentItem, ModelMode, ToolId } from '../types';

interface ComposerProps {
  value: string;
  activeTool: ToolId | null;
  modelMode: ModelMode;
  attachments: AttachmentItem[];
  isStreaming: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onSelectTool: (tool: ToolId | null) => void;
  onSelectModel: (mode: ModelMode) => void;
  onAddAttachments: (files: FileList) => void;
  onRemoveAttachment: (id: string) => void;
  onPreviewAttachment: (att: AttachmentItem) => void;
  onSend: () => void;
  onStopStreaming: () => void;
  onOpenVoiceMode: () => void;
  onOpenAgentMode: () => void;
}

export const Composer: React.FC<ComposerProps> = ({
  value,
  activeTool,
  modelMode,
  attachments,
  isStreaming,
  inputRef,
  onChange,
  onSelectTool,
  onSelectModel,
  onAddAttachments,
  onRemoveAttachment,
  onPreviewAttachment,
  onSend,
  onStopStreaming,
  onOpenVoiceMode,
  onOpenAgentMode,
}) => {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const popoverRootRef = useRef<HTMLDivElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const imgFileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRootRef.current && !popoverRootRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
        setModelPopoverOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsOpen(false);
        setModelPopoverOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value, inputRef]);

  const toggleDictation = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      onOpenVoiceMode();
      return;
    }

    if (isDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsDictating(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((res: any) => res[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          onChange(value ? `${value.trimEnd()} ${transcript}` : transcript);
        }
      };

      recognition.onerror = () => setIsDictating(false);
      recognition.onend = () => setIsDictating(false);

      recognitionRef.current = recognition;
      recognition.start();
      setIsDictating(true);
    } catch {
      setIsDictating(false);
    }
  };

  const activeModel = MODEL_MODES.find((m) => m.id === modelMode) ?? MODEL_MODES[0];
  const canSend = value.trim().length > 0 || attachments.length > 0;

  return (
    <footer className="sticky bottom-0 z-20 px-3 sm:px-4 md:px-6 pb-3 sm:pb-4 md:pb-6 pt-2 bg-surface/85 backdrop-blur-md">
      <div className="max-w-3xl mx-auto relative" ref={popoverRootRef}>
        {/* MODEL SELECTOR POPOVER (6 Categories) */}
        {modelPopoverOpen && (
          <div
            role="menu"
            className="absolute bottom-full left-0 mb-2 w-full max-w-[min(36rem,calc(100vw-1.5rem))] p-3 rounded-xl bg-surface-container-high border border-outline-variant z-30 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between px-1.5">
              <span className="font-label text-xs font-medium text-on-surface">
                Select AI Model Profile
              </span>
              <span className="font-label text-xs text-on-surface-variant">
                Switch mid-conversation
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {MODEL_MODES.map((m) => {
                const selected = modelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectModel(m.id);
                      setModelPopoverOpen(false);
                      inputRef.current?.focus();
                    }}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg text-left transition-colors ${
                      selected
                        ? 'bg-surface-container-highest ring-1 ring-primary'
                        : 'hover:bg-surface-container-highest/70'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] mt-0.5 shrink-0 ${
                        selected ? 'text-primary' : 'text-secondary'
                      }`}
                      aria-hidden="true"
                    >
                      {m.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-label text-sm font-medium text-on-surface truncate">
                          {m.category}
                        </span>
                        {selected && (
                          <span className="material-symbols-outlined text-sm text-primary" aria-hidden="true">
                            check
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-on-surface-variant leading-snug mt-0.5">
                        {m.description}
                      </div>
                      <div className="font-mono text-[11px] text-secondary mt-1">
                        {m.capabilities}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ADVANCED AI TOOLS POPOVER (10 Tools) */}
        {toolsOpen && (
          <div
            role="menu"
            className="absolute bottom-full left-0 mb-2 w-full max-w-[min(42rem,calc(100vw-1.5rem))] p-4 rounded-xl bg-surface-container-high border border-outline-variant z-30 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between px-1">
              <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface">
                Advanced AI Tools
              </span>
              <div className="flex items-center gap-3">
                {activeTool && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTool(null);
                      setToolsOpen(false);
                    }}
                    className="font-label text-[12px] text-primary hover:underline"
                  >
                    Clear selection
                  </button>
                )}
                <span className="font-label text-[12px] leading-[14px] text-on-surface-variant hidden sm:inline">
                  Select a capability for this prompt
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[55vh] overflow-y-auto">
              {AI_TOOLS.map((tool) => {
                const isSelected = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      if (tool.id === 'Voice Mode') {
                        setToolsOpen(false);
                        onOpenVoiceMode();
                        return;
                      }
                      if (tool.id === 'Agent Mode') {
                        setToolsOpen(false);
                        onOpenAgentMode();
                        return;
                      }
                      onSelectTool(isSelected ? null : tool.id);
                      setToolsOpen(false);
                      inputRef.current?.focus();
                    }}
                    className={`flex items-start gap-2.5 p-2 rounded-md text-left transition-colors duration-100 ${
                      isSelected
                        ? 'bg-surface-container-highest ring-1 ring-primary'
                        : 'hover:bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${tool.colorClass} mt-0.5 shrink-0`}
                      aria-hidden="true"
                    >
                      {tool.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-label text-[14px] leading-[20px] font-medium text-on-surface">
                          {tool.title}
                        </span>
                        {isSelected && (
                          <span className="material-symbols-outlined text-sm text-primary" aria-hidden="true">
                            check
                          </span>
                        )}
                      </div>
                      <div className="font-label text-[12px] leading-[14px] text-on-surface-variant">
                        {tool.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* COMPOSER BOX */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              onAddAttachments(e.dataTransfer.files);
            }
          }}
          className={`p-3.5 sm:p-4 rounded-xl bg-surface-container border transition-colors duration-100 flex flex-col gap-2 ${
            isDragging
              ? 'border-primary bg-surface-container-high'
              : 'border-outline-variant focus-within:border-primary'
          }`}
        >
          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pb-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-xs text-on-surface"
                >
                  <button
                    type="button"
                    onClick={() => onPreviewAttachment(att)}
                    className="inline-flex items-center gap-1.5 hover:text-primary transition-colors min-w-0"
                    title="Inspect attachment"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded object-cover shrink-0"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-base text-secondary shrink-0" aria-hidden="true">
                        description
                      </span>
                    )}
                    <span className="truncate max-w-[130px]">{att.name}</span>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums shrink-0">
                      {att.size >= 1024 * 1024
                        ? `${(att.size / (1024 * 1024)).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(att.size / 1024))} KB`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                    className="text-on-surface-variant hover:text-error transition-colors ml-0.5"
                  >
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <label htmlFor="composer-input" className="sr-only">
            Message NEXUS AI
          </label>
          <textarea
            id="composer-input"
            ref={inputRef}
            rows={2}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (canSend && !isStreaming) {
                  onSend();
                }
              }
            }}
            placeholder="Ask anything, explore ideas, or create something..."
            className="w-full resize-none bg-transparent border-0 p-0 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0 font-body text-[16px] leading-[26px]"
          />

          <input
            ref={docFileInputRef}
            type="file"
            multiple
            accept=".pdf,.txt,.md,.csv,.json,.py,.ts,.tsx,.js,.jsx,.html,.css,.sql,.yaml,.yml"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <input
            ref={imgFileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left Composer Controls */}
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => docFileInputRef.current?.click()}
                aria-label="Attach file"
                title="Attach document or code"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-100"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  attach_file
                </span>
              </button>

              <button
                type="button"
                onClick={() => imgFileInputRef.current?.click()}
                aria-label="Upload image"
                title="Upload image"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-100"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_photo_alternate
                </span>
              </button>

              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={toolsOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setModelPopoverOpen(false);
                  setToolsOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border transition-colors duration-100 whitespace-nowrap ${
                  activeTool
                    ? 'bg-primary-container/25 text-primary border-primary/50 hover:bg-primary-container/35'
                    : 'bg-surface-container-high text-on-surface border-outline-variant hover:bg-surface-container-highest'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${
                    activeTool ? 'text-primary' : 'text-secondary'
                  }`}
                  aria-hidden="true"
                >
                  tune
                </span>
                <span className="font-label text-[12px] leading-[16px] font-medium">
                  {activeTool || 'Tools'}
                </span>
              </button>

              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={modelPopoverOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setToolsOpen(false);
                  setModelPopoverOpen((v) => !v);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface-container-high text-on-surface-variant border border-outline-variant hover:bg-surface-container-highest hover:text-on-surface transition-colors duration-100 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                  {activeModel.icon}
                </span>
                <span className="font-label text-[12px] leading-[16px] font-medium">
                  {activeModel.category}
                </span>
              </button>
            </div>

            {/* Right Composer Controls */}
            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={toggleDictation}
                aria-label="Dictate with microphone"
                title={isDictating ? 'Stop dictation' : 'Dictate with microphone'}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-100 ${
                  isDictating
                    ? 'bg-error-container text-error animate-pulse'
                    : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  mic
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenVoiceMode}
                aria-label="Start voice conversation"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface-container-high text-primary border border-outline-variant hover:bg-surface-container-highest transition-colors duration-100 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  graphic_eq
                </span>
                <span className="font-label text-[12px] leading-[16px] font-medium">Voice</span>
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  aria-label="Stop generation"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-highest text-on-surface border border-outline-variant hover:bg-error-container hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-100"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    stop
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSend}
                  disabled={!canSend}
                  aria-label="Send message"
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-100 ${
                    canSend
                      ? 'bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary'
                      : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_upward
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-1.5 text-center font-label text-[12px] leading-[14px] text-on-surface-variant">
          NEXUS AI can make mistakes. Verify critical code and architectural decisions.
        </p>
      </div>
    </footer>
  );
};
