import React, { useState } from 'react';
import { LibraryItem } from '../types';
import { sanitizeSvgToDataUrl } from '../utils/security';

interface LibraryViewProps {
  items: LibraryItem[];
  onDeleteItem: (id: string) => void;
}

type LibraryFilter = 'all' | LibraryItem['kind'];

const FILTER_TABS: Array<{ id: LibraryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'snippet', label: 'Snippets' },
  { id: 'response', label: 'Responses' },
  { id: 'document', label: 'Documents' },
  { id: 'research', label: 'Research' },
  { id: 'dataset', label: 'Datasets' },
  { id: 'visual', label: 'Visuals' },
];

export const LibraryView: React.FC<LibraryViewProps> = ({ items, onDeleteItem }) => {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showRawSvg, setShowRawSvg] = useState<Record<string, boolean>>({});

  const visibleItems = items.filter((item) => {
    const matchesKind = filter === 'all' || item.kind === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      item.conversationTitle.toLowerCase().includes(q);
    return matchesKind && matchesSearch;
  });

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
            Library
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
            Saved code blocks, architectural insights, documents, datasets, and generated visuals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant w-fit max-w-full">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-surface-container-highest text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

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
          placeholder="Filter saved items..."
          className="w-full pl-9 pr-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary text-sm"
        />
      </div>

      {visibleItems.length === 0 ? (
        <div className="p-8 rounded-xl bg-surface-container border border-outline-variant text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-3xl text-primary" aria-hidden="true">
            collections_bookmark
          </span>
          <p className="font-title text-base font-semibold text-on-surface">
            No saved items match this view
          </p>
          <p className="text-sm text-on-surface-variant max-w-md">
            Use the Save or Bookmark buttons on any code block or response in a chat to collect it here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {visibleItems.map((item) => {
            const svgUrl = item.kind === 'visual' ? sanitizeSvgToDataUrl(item.content) : null;
            const viewingRaw = Boolean(showRawSvg[item.id]);

            return (
              <div
                key={item.id}
                className="rounded-xl bg-surface-container border border-outline-variant overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2 bg-surface-container-low">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-sm font-medium text-on-surface truncate">
                      {item.title}
                    </span>
                    <span className="text-xs text-on-surface-variant" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-secondary capitalize">{item.kind}</span>
                    <span className="text-xs text-on-surface-variant" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-on-surface-variant truncate">
                      {item.conversationTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {svgUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setShowRawSvg((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          {viewingRaw ? 'image' : 'code'}
                        </span>
                        <span>{viewingRaw ? 'Preview' : 'SVG'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, item.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        {copiedId === item.id ? 'check' : 'content_copy'}
                      </span>
                      <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-surface-container-high hover:text-error transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                </div>

                {svgUrl && !viewingRaw ? (
                  <div className="p-4 bg-surface-container-lowest flex flex-col items-center gap-2">
                    <img
                      src={svgUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-64 object-contain"
                    />
                    {item.prompt && (
                      <p className="text-xs text-on-surface-variant text-center">{item.prompt}</p>
                    )}
                  </div>
                ) : (
                  <pre className="p-4 overflow-x-auto font-mono text-[13px] text-on-surface leading-relaxed max-h-64">
                    <code>{item.content}</code>
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
