import {
  AgentRun,
  Conversation,
  FeedbackEntry,
  LibraryItem,
  MemoryItem,
  ProjectItem,
  UserSettings,
} from '../types';
import {
  DEFAULT_SETTINGS,
  INITIAL_CONVERSATIONS,
  INITIAL_LIBRARY,
  INITIAL_MEMORIES,
  INITIAL_PROJECTS,
} from '../data/seedData';

const STORAGE_KEYS = {
  conversations: 'nexus_ai_conversations_v2',
  projects: 'nexus_ai_projects_v2',
  library: 'nexus_ai_library_v2',
  memories: 'nexus_ai_memories_v2',
  agentRuns: 'nexus_ai_agent_runs_v2',
  settings: 'nexus_ai_settings_v2',
  feedback: 'nexus_ai_feedback_v2',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.conversations);
    if (raw === null) return INITIAL_CONVERSATIONS;
    const data = JSON.parse(raw) as Conversation[];
    return Array.isArray(data) ? data : INITIAL_CONVERSATIONS;
  } catch {
    return INITIAL_CONVERSATIONS;
  }
}

export function saveConversations(conversations: Conversation[]): void {
  const sanitized = conversations.map((c) => ({
    ...c,
    messages: c.messages.map((m) => ({
      ...m,
      isStreaming: false,
      attachments: m.attachments?.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
      })),
    })),
  }));
  safeWrite(STORAGE_KEYS.conversations, sanitized);
}

export function loadProjects(): ProjectItem[] {
  return safeRead<ProjectItem[]>(STORAGE_KEYS.projects, INITIAL_PROJECTS);
}

export function saveProjects(projects: ProjectItem[]): void {
  safeWrite(STORAGE_KEYS.projects, projects);
}

export function loadLibrary(): LibraryItem[] {
  return safeRead<LibraryItem[]>(STORAGE_KEYS.library, INITIAL_LIBRARY);
}

export function saveLibrary(items: LibraryItem[]): void {
  safeWrite(STORAGE_KEYS.library, items);
}

export function loadMemories(): MemoryItem[] {
  return safeRead<MemoryItem[]>(STORAGE_KEYS.memories, INITIAL_MEMORIES);
}

export function saveMemories(items: MemoryItem[]): void {
  safeWrite(STORAGE_KEYS.memories, items);
}

export function loadAgentRuns(): AgentRun[] {
  return safeRead<AgentRun[]>(STORAGE_KEYS.agentRuns, []);
}

export function saveAgentRuns(runs: AgentRun[]): void {
  safeWrite(STORAGE_KEYS.agentRuns, runs);
}

export function loadFeedback(): FeedbackEntry[] {
  return safeRead<FeedbackEntry[]>(STORAGE_KEYS.feedback, []);
}

export function saveFeedback(entries: FeedbackEntry[]): void {
  safeWrite(STORAGE_KEYS.feedback, entries.slice(0, 50));
}

export function loadSettings(): UserSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<UserSettings>>(STORAGE_KEYS.settings, {}) };
}

export function saveSettings(settings: UserSettings): void {
  safeWrite(STORAGE_KEYS.settings, settings);
}

export function resetAllWorkspaceData(): void {
  Object.values(STORAGE_KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // Ignore
    }
  });
}

export function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}
