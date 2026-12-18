import React, { useMemo, useState } from 'react';
import { MEMORY_CATEGORIES } from '../data/seedData';
import { MemoryCategory, MemoryItem } from '../types';
import { detectDuplicateMemory, retrieveRelevantMemories } from '../utils/memoryEngine';

interface MemoryViewProps {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  isSignedIn?: boolean;
  userEmail?: string;
  onSignIn?: () => void;
  onToggleMemoryEnabled: (enabled: boolean) => void;
  onAddMemory: (category: MemoryCategory, title: string, content: string, priority: number) => void;
  onUpdateMemory: (
    id: string,
    category: MemoryCategory,
    title: string,
    content: string,
    priority: number
  ) => void;
  onDeleteMemory: (id: string) => void;
}

export const MemoryView: React.FC<MemoryViewProps> = ({
  memories,
  memoryEnabled,
  isSignedIn = false,
  userEmail,
  onSignIn,
  onToggleMemoryEnabled,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | MemoryCategory>('all');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);

  const [newCategory, setNewCategory] = useState<MemoryCategory>('saved_facts');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newPriority, setNewPriority] = useState<number>(3);
  const [ignoreDuplicateOnce, setIgnoreDuplicateOnce] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<MemoryCategory>('saved_facts');
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editPriority, setEditPriority] = useState<number>(3);

  const duplicateMatch = useMemo(() => {
    if (!adding || ignoreDuplicateOnce) return null;
    if (newTitle.trim().length < 3 && newContent.trim().length < 6) return null;
    return detectDuplicateMemory(newTitle, newContent, memories);
  }, [adding, ignoreDuplicateOnce, newTitle, newContent, memories]);

  const rankedItems = useMemo(() => {
    const baseList = memories.filter(
      (m) => selectedCategory === 'all' || m.category === selectedCategory
    );
    const q = search.trim();
    if (!q) {
      return baseList
        .slice()
        .sort((a, b) => (b.priority ?? 3) - (a.priority ?? 3))
        .map((m) => ({ memory: m, score: null as number | null }));
    }
    const ranked = retrieveRelevantMemories(q, baseList, undefined, baseList.length);
    return ranked.map((r) => ({ memory: r.memory, score: r.score }));
  }, [memories, selectedCategory, search]);

  const getCategoryMeta = (cat: MemoryCategory) =>
    MEMORY_CATEGORIES.find((c) => c.id === cat) ?? MEMORY_CATEGORIES[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    if (duplicateMatch && !ignoreDuplicateOnce) {
      return;
    }
    onAddMemory(newCategory, newTitle.trim(), newContent.trim(), newPriority);
    setNewTitle('');
    setNewContent('');
    setNewPriority(3);
    setIgnoreDuplicateOnce(false);
    setAdding(false);
  };

  const handleMergeDuplicate = () => {
    if (!duplicateMatch) return;
    const target = duplicateMatch.match;
    onUpdateMemory(
      target.id,
      newCategory,
      newTitle.trim() || target.title,
      newContent.trim() || target.content,
      Math.max(target.priority ?? 3, newPriority)
    );
    setNewTitle('');
    setNewContent('');
    setNewPriority(3);
    setIgnoreDuplicateOnce(false);
    setAdding(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
            Memory
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
            Semantic long-term memory with priority weighting, duplicate detection, and cross-session retrieval.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
            {isSignedIn ? (
              <span>Cloud sync active{userEmail ? ` · ${userEmail}` : ''}</span>
            ) : (
              <>
                <span>Local browser storage</span>
                {onSignIn && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="text-secondary hover:text-primary underline underline-offset-2 transition-colors"
                    >
                      Sign in with Google for cloud sync
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant">
            <span className="font-label text-xs font-medium text-on-surface">
              Use Memory in Chat
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={memoryEnabled}
              onClick={() => onToggleMemoryEnabled(!memoryEnabled)}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                memoryEnabled ? 'bg-primary-container' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-on-primary-container transition-transform ${
                  memoryEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAdding((v) => !v);
              setIgnoreDuplicateOnce(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary font-label text-sm font-medium transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {adding ? 'close' : 'add'}
            </span>
            <span>{adding ? 'Cancel' : 'Add Memory'}</span>
          </button>
        </div>
      </div>

      {/* Add Memory Form */}
      {adding && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mem-cat" className="font-label text-xs font-medium text-on-surface-variant">
                Category
              </label>
              <select
                id="mem-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                {MEMORY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mem-title" className="font-label text-xs font-medium text-on-surface-variant">
                Title
              </label>
              <input
                id="mem-title"
                type="text"
                required
                maxLength={160}
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  setIgnoreDuplicateOnce(false);
                }}
                placeholder="e.g. Preferred testing framework"
                className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mem-priority" className="font-label text-xs font-medium text-on-surface-variant">
                Priority (1–5)
              </label>
              <select
                id="mem-priority"
                value={newPriority}
                onChange={(e) => setNewPriority(Number(e.target.value))}
                className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value={5}>5 · Critical always-include</option>
                <option value={4}>4 · High priority</option>
                <option value={3}>3 · Standard</option>
                <option value={2}>2 · Low priority</option>
                <option value={1}>1 · Reference only</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mem-body" className="font-label text-xs font-medium text-on-surface-variant">
              Memory Content
            </label>
            <textarea
              id="mem-body"
              rows={2}
              required
              maxLength={4000}
              value={newContent}
              onChange={(e) => {
                setNewContent(e.target.value);
                setIgnoreDuplicateOnce(false);
              }}
              placeholder="Write the preference, context, or fact NEXUS AI should remember..."
              className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>

          {duplicateMatch && (
            <div className="p-3.5 rounded-lg bg-warning-container/30 border border-warning/40 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2 text-warning font-medium">
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  content_copy
                </span>
                <span>
                  Similar memory detected: “{duplicateMatch.match.title}” (match {Math.round(duplicateMatch.similarity * 100)}%)
                </span>
              </div>
              <p className="text-on-surface-variant">
                {duplicateMatch.match.content}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleMergeDuplicate}
                  className="px-3 py-1.5 rounded bg-primary-container text-on-primary-container font-medium hover:bg-primary hover:text-on-primary"
                >
                  Update Existing Memory
                </button>
                <button
                  type="button"
                  onClick={() => setIgnoreDuplicateOnce(true)}
                  className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high"
                >
                  Keep Both
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-4 py-2 rounded-md text-xs font-medium text-on-surface-variant hover:bg-surface-container-high"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(duplicateMatch)}
              className="px-4 py-2 rounded-md bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary disabled:opacity-50"
            >
              Save Memory
            </button>
          </div>
        </form>
      )}

      {/* Semantic Search + Category Filter Tabs */}
      <div className="flex flex-col gap-3">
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
            placeholder="Semantic memory search (ranks by relevance & priority)..."
            className="w-full pl-9 pr-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant w-fit">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-surface-container-highest text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            All ({memories.length})
          </button>
          {MEMORY_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-surface-container-highest text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Memory Cards */}
      {rankedItems.length === 0 ? (
        <div className="p-8 rounded-xl bg-surface-container border border-outline-variant text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-3xl text-primary" aria-hidden="true">
            memory
          </span>
          <p className="font-title text-base font-semibold text-on-surface">
            No matching memories
          </p>
          <p className="text-sm text-on-surface-variant max-w-md">
            Add a personal preference, architecture convention, or saved fact to personalize future chats.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rankedItems.map(({ memory: mem, score }) => {
            const meta = getCategoryMeta(mem.category);
            const isEditing = editingId === mem.id;

            return (
              <div
                key={mem.id}
                className={`p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col justify-between gap-3 ${
                  !memoryEnabled ? 'opacity-65' : ''
                }`}
              >
                {isEditing ? (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                        className="px-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                      >
                        {MEMORY_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(Number(e.target.value))}
                        className="px-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                      >
                        <option value={5}>Priority 5</option>
                        <option value={4}>Priority 4</option>
                        <option value={3}>Priority 3</option>
                        <option value={2}>Priority 2</option>
                        <option value={1}>Priority 1</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      maxLength={160}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface"
                    />
                    <textarea
                      rows={3}
                      maxLength={4000}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-sm text-on-surface"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1 rounded text-xs text-on-surface-variant hover:bg-surface-container-high"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editTitle.trim() && editContent.trim()) {
                            onUpdateMemory(
                              mem.id,
                              editCategory,
                              editTitle.trim(),
                              editContent.trim(),
                              editPriority
                            );
                          }
                          setEditingId(null);
                        }}
                        className="px-3 py-1 rounded text-xs bg-primary-container text-on-primary-container"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant">
                        <span className="material-symbols-outlined text-sm text-secondary" aria-hidden="true">
                          {meta.icon}
                        </span>
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">P{mem.priority ?? 3}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{mem.updatedAt}</span>
                        {score !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-primary tabular-nums">
                              Rel {score.toFixed(2)}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(mem.id);
                            setEditCategory(mem.category);
                            setEditTitle(mem.title);
                            setEditContent(mem.content);
                            setEditPriority(mem.priority ?? 3);
                          }}
                          aria-label={`Edit ${mem.title}`}
                          className="w-7 h-7 rounded inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(mem.id)}
                          aria-label={`Delete ${mem.title}`}
                          className="w-7 h-7 rounded inline-flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <h2 className="font-title text-sm font-semibold text-on-surface">
                      {mem.title}
                    </h2>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {mem.content}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
