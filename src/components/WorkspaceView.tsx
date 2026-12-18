import React, { useMemo, useRef, useState } from 'react';
import {
  Conversation,
  LibraryItem,
  ProjectItem,
  ToolId,
  WorkspaceSection,
} from '../types';
import { ProjectsView } from './ProjectsView';
import { sanitizeSvgToDataUrl } from '../utils/security';

interface WorkspaceViewProps {
  library: LibraryItem[];
  projects: ProjectItem[];
  conversations: Conversation[];
  activeProjectId: string | null;
  onDeleteLibraryItem: (id: string) => void;
  onCreateProject: (name: string, description: string, systemPrompt: string) => void;
  onDeleteProject: (id: string) => void;
  onStartChatInProject: (projectId: string) => void;
  onSelectConversation: (convId: string) => void;
  onOpenInChat: (prompt: string, tool?: ToolId) => void;
}

const SECTIONS: Array<{ id: WorkspaceSection; label: string; icon: string }> = [
  { id: 'documents', label: 'Documents', icon: 'description' },
  { id: 'code', label: 'Code', icon: 'code' },
  { id: 'research', label: 'Research', icon: 'science' },
  { id: 'data', label: 'Data Analysis', icon: 'analytics' },
  { id: 'projects', label: 'Projects', icon: 'folder_special' },
  { id: 'files', label: 'File Library', icon: 'perm_media' },
];

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvRows(csvText: string): string[][] {
  return csvText
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 14)
    .map(parseCsvLine);
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  library,
  projects,
  conversations,
  activeProjectId,
  onDeleteLibraryItem,
  onCreateProject,
  onDeleteProject,
  onStartChatInProject,
  onSelectConversation,
  onOpenInChat,
}) => {
  const [section, setSection] = useState<WorkspaceSection>('documents');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const sectionItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return library.filter((item) => {
      const matchesSection =
        section === 'documents'
          ? item.kind === 'document' || item.kind === 'response'
          : section === 'code'
          ? item.kind === 'snippet'
          : section === 'research'
          ? item.kind === 'research'
          : section === 'data'
          ? item.kind === 'dataset'
          : section === 'files'
          ? true
          : false;

      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.conversationTitle.toLowerCase().includes(q);

      return matchesSection && matchesSearch;
    });
  }, [library, section, search]);

  const activeItem =
    sectionItems.find((i) => i.id === selectedId) ?? sectionItems[0] ?? null;

  const visualItems = library.filter((i) => i.kind === 'visual');

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
            AI Workspace
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
            Browse documents, code artifacts, research briefs, datasets, and generated visuals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onOpenInChat(
                'Generate a high-resolution SVG architectural diagram of ',
                'Image Generation'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-surface-container border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-base text-tertiary" aria-hidden="true">
              image
            </span>
            <span>Create Visual</span>
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant w-fit max-w-full overflow-x-auto">
        {SECTIONS.map((s) => {
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSection(s.id);
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-surface-container-highest text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {s.icon}
              </span>
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {section === 'projects' ? (
        <div className="-mx-4 md:-mx-6">
          <ProjectsView
            projects={projects}
            conversations={conversations}
            activeProjectId={activeProjectId}
            onCreateProject={onCreateProject}
            onDeleteProject={onDeleteProject}
            onStartChatInProject={onStartChatInProject}
            onSelectConversation={onSelectConversation}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Search */}
          <div className="relative flex items-center max-w-md">
            <span
              className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${SECTIONS.find((s) => s.id === section)?.label.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>

          {/* Visual Gallery spotlight in File Library */}
          {section === 'files' && visualItems.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-sm font-semibold text-on-surface">
                  Generated Visual Gallery
                </h2>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {visualItems.length} {visualItems.length === 1 ? 'asset' : 'assets'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visualItems.map((vis) => {
                  const url = sanitizeSvgToDataUrl(vis.content);
                  return (
                    <div
                      key={vis.id}
                      className="rounded-xl bg-surface-container border border-outline-variant overflow-hidden flex flex-col"
                    >
                      <div className="p-3 bg-surface-container-lowest flex items-center justify-center h-44">
                        {url ? (
                          <img
                            src={url}
                            alt={vis.title}
                            referrerPolicy="no-referrer"
                            className="max-w-full max-h-full object-contain"
                          />
                        ) : (
                          <span className="material-symbols-outlined text-3xl text-on-surface-variant">
                            image
                          </span>
                        )}
                      </div>
                      <div className="p-3 border-t border-outline-variant flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-on-surface truncate">
                            {vis.title}
                          </div>
                          <div className="text-xs text-on-surface-variant truncate">
                            {vis.prompt || vis.conversationTitle}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(vis.id);
                            setTimeout(() => {
                              previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }, 30);
                          }}
                          className="px-2.5 py-1 rounded bg-surface-container-high text-xs text-on-surface hover:bg-surface-container-highest shrink-0"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Browser + Artifact Preview Split */}
          {sectionItems.length === 0 ? (
            <div className="p-8 rounded-xl bg-surface-container border border-outline-variant text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-3xl text-secondary" aria-hidden="true">
                {SECTIONS.find((s) => s.id === section)?.icon || 'folder'}
              </span>
              <p className="font-title text-base font-semibold text-on-surface">
                No artifacts in this section yet
              </p>
              <p className="text-sm text-on-surface-variant max-w-md">
                Save code snippets, research briefs, or generated visuals from any conversation to organize them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* File Browser List */}
              <div className="lg:col-span-5 rounded-xl bg-surface-container border border-outline-variant overflow-hidden divide-y divide-outline-variant/60">
                {sectionItems.map((item) => {
                  const selected = activeItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full p-3.5 text-left flex items-start justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-surface-container-high text-on-surface'
                          : 'hover:bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-xs font-medium text-on-surface truncate">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-on-surface-variant mt-1">
                          <span className="capitalize">{item.kind}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.conversationTitle}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                        {item.savedAt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Artifact Preview */}
              {activeItem && (
                <div
                  ref={previewRef}
                  className="lg:col-span-7 rounded-xl bg-surface-container border border-outline-variant overflow-hidden flex flex-col"
                >
                  <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-medium text-on-surface truncate">
                        {activeItem.title}
                      </div>
                      <div className="text-xs text-on-surface-variant">
                        From {activeItem.conversationTitle} · {activeItem.savedAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenInChat(
                            `Review and extend this artifact (${activeItem.title}):\n\n\`\`\`${
                              activeItem.language || ''
                            }\n${activeItem.content.slice(0, 3500)}\n\`\`\``,
                            activeItem.kind === 'dataset'
                              ? 'Data Analysis'
                              : activeItem.kind === 'snippet'
                              ? 'Code Execution'
                              : 'Document Analysis'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          chat
                        </span>
                        <span>Ask AI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(activeItem.id, activeItem.content)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface-container-high text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          {copiedId === activeItem.id ? 'check' : 'content_copy'}
                        </span>
                        <span>{copiedId === activeItem.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteLibraryItem(activeItem.id)}
                        aria-label={`Delete ${activeItem.title}`}
                        className="w-8 h-8 rounded-md inline-flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors"
                      >
                        <span className="material-symbols-outlined text-base" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-surface-container-lowest overflow-auto max-h-[460px]">
                    {activeItem.kind === 'visual' && sanitizeSvgToDataUrl(activeItem.content) ? (
                      <div className="flex flex-col items-center gap-3">
                        <img
                          src={sanitizeSvgToDataUrl(activeItem.content)!}
                          alt={activeItem.title}
                          referrerPolicy="no-referrer"
                          className="max-w-full max-h-[340px] object-contain"
                        />
                        {activeItem.prompt && (
                          <p className="text-xs text-on-surface-variant">{activeItem.prompt}</p>
                        )}
                      </div>
                    ) : activeItem.kind === 'dataset' ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-outline-variant">
                              {parseCsvRows(activeItem.content)[0]?.map((h, i) => (
                                <th
                                  key={i}
                                  className="px-3 py-2 font-mono text-xs text-secondary whitespace-nowrap"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {parseCsvRows(activeItem.content)
                              .slice(1)
                              .map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-3 py-2 font-mono text-xs text-on-surface tabular-nums whitespace-nowrap"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <pre className="font-mono text-[13px] text-on-surface leading-relaxed whitespace-pre-wrap">
                        <code>{activeItem.content}</code>
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
