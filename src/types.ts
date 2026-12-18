export type ToolId =
  | 'Web Search'
  | 'Deep Research'
  | 'Advanced Reasoning'
  | 'Image Generation'
  | 'Image Understanding'
  | 'Data Analysis'
  | 'Code Execution'
  | 'Document Analysis'
  | 'Voice Mode'
  | 'Agent Mode';

export type ModelMode =
  | 'fast'
  | 'balanced'
  | 'reasoning'
  | 'coding'
  | 'creative'
  | 'research';

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface CitationSource {
  url: string;
  title?: string;
}

export interface VerificationReport {
  status: 'verified' | 'caution' | 'needs_correction';
  summary: string;
  facts: string[];
  assumptions: string[];
  estimates: string[];
  uncertaintyNotes: string[];
  calculationCheck: string;
  correctedNote?: string;
  sources?: CitationSource[];
  verifiedAt: string;
}

export interface RetrievedMemoryRef {
  id: string;
  title: string;
  category: MemoryCategory;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  modelLabel?: string;
  toolUsed?: ToolId | null;
  thoughts?: string;
  citations?: CitationSource[];
  attachments?: AttachmentItem[];
  feedback?: 'up' | 'down' | null;
  feedbackNote?: string;
  bookmarked?: boolean;
  isStreaming?: boolean;
  error?: string;
  retrievedMemories?: RetrievedMemoryRef[];
  verification?: VerificationReport;
}

export interface Conversation {
  id: string;
  title: string;
  pinned: boolean;
  projectId?: string | null;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  createdAt: number;
}

export type WorkspaceSection =
  | 'documents'
  | 'code'
  | 'research'
  | 'data'
  | 'projects'
  | 'files';

export interface LibraryItem {
  id: string;
  title: string;
  kind: 'snippet' | 'response' | 'visual' | 'document' | 'research' | 'dataset';
  language?: string;
  content: string;
  conversationTitle: string;
  savedAt: string;
  prompt?: string;
}

export type MemoryCategory =
  | 'personal'
  | 'preferences'
  | 'long_term'
  | 'recent_context'
  | 'saved_facts';

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  priority?: number;
  embedding?: number[];
  updatedAt: string;
}

export interface FeedbackEntry {
  id: string;
  conversationId: string;
  messageId: string;
  rating: 'up' | 'down';
  note?: string;
  modelLabel?: string;
  createdAt: string;
}

export type AgentStepStatus =
  | 'pending'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'skipped'
  | 'failed';

export interface AgentStep {
  id: string;
  title: string;
  description: string;
  tool: string;
  requiresApproval: boolean;
  status: AgentStepStatus;
  output?: string;
  attempts?: number;
  citations?: CitationSource[];
}

export interface AgentRun {
  id: string;
  goal: string;
  status: 'idle' | 'planning' | 'running' | 'paused' | 'awaiting_approval' | 'completed' | 'stopped';
  steps: AgentStep[];
  finalSummary?: string;
  createdAt: number;
}

export interface UserSettings {
  userName: string;
  userEmail: string;
  language: string;
  themeContrast: 'charcoal' | 'obsidian';
  compactMode: boolean;
  fontSize: 'default' | 'comfortable';
  defaultModelMode: ModelMode;
  streamResponses: boolean;
  showReasoningTrace: boolean;
  customInstructions: string;
  responseTone: 'concise' | 'balanced' | 'detailed';
  memoryEnabled: boolean;
  autoSaveFacts: boolean;
  voiceAutoSpeak: boolean;
  voiceRate: number;
  voiceName: string;
}

export type ActiveWorkspaceView =
  | 'chat'
  | 'agent'
  | 'memory'
  | 'workspace'
  | 'projects'
  | 'library'
  | 'settings';
