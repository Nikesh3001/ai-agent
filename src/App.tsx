import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { ChatMessageList } from './components/ChatMessageList';
import { Composer } from './components/Composer';
import { ProjectsView } from './components/ProjectsView';
import { LibraryView } from './components/LibraryView';
import { SettingsView } from './components/SettingsView';
import { VoiceModeModal } from './components/VoiceModeModal';
import { AttachmentPreviewModal } from './components/AttachmentPreviewModal';
import { AgentModeView } from './components/AgentModeView';
import { MemoryView } from './components/MemoryView';
import { WorkspaceView } from './components/WorkspaceView';
import {
  INITIAL_CONVERSATIONS,
  INITIAL_MEMORIES,
  INITIAL_PROJECTS,
  MODEL_MODES,
} from './data/seedData';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  ActiveWorkspaceView,
  AgentRun,
  AttachmentItem,
  ChatMessage,
  CitationSource,
  Conversation,
  FeedbackEntry,
  LibraryItem,
  MemoryCategory,
  MemoryItem,
  ModelMode,
  ProjectItem,
  RetrievedMemoryRef,
  ToolId,
  UserSettings,
  VerificationReport,
} from './types';
import {
  compileFeedbackGuidance,
  computeLocalVector,
  detectDuplicateMemory,
  generateMemoryEmbedding,
  retrieveRelevantMemories,
  toRetrievedRefs,
} from './utils/memoryEngine';
import {
  deleteCloudConversation,
  deleteCloudMemory,
  deleteCloudProject,
  ensureUserProfile,
  loadCloudConversations,
  loadCloudFeedback,
  loadCloudMemories,
  loadCloudProjects,
  saveCloudFeedback,
  upsertCloudConversation,
  upsertCloudMemory,
  upsertCloudMessage,
  upsertCloudProject,
} from './utils/firestoreSync';
import {
  formatCurrentTime,
  loadAgentRuns,
  loadConversations,
  loadFeedback,
  loadLibrary,
  loadMemories,
  loadProjects,
  loadSettings,
  resetAllWorkspaceData,
  saveAgentRuns,
  saveConversations,
  saveFeedback,
  saveLibrary,
  saveMemories,
  saveProjects,
  saveSettings,
} from './utils/storage';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const SEED_MEMORY_IDS = new Set(INITIAL_MEMORIES.map((m) => m.id));
const SEED_CONV_IDS = new Set(INITIAL_CONVERSATIONS.map((c) => c.id));
const SEED_PROJECT_IDS = new Set(INITIAL_PROJECTS.map((p) => p.id));

function mergeCloudWithLocal<T extends { id: string }>(
  cloudItems: T[],
  localItems: T[],
  seedIds: Set<string>
): T[] {
  if (cloudItems.length === 0) return localItems;
  const cloudIds = new Set(cloudItems.map((i) => i.id));
  const localCustom = localItems.filter((i) => !seedIds.has(i.id) && !cloudIds.has(i.id));
  return [...localCustom, ...cloudItems];
}

const MAX_BINARY_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TEXT_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

async function readFileAsAttachment(file: File): Promise<AttachmentItem> {
  const id = makeId('att');
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isImage || isPdf) {
    if (file.size > MAX_BINARY_ATTACHMENT_BYTES) {
      throw new Error(`"${file.name}" exceeds the 10 MB limit for images and PDFs.`);
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.split(',')[1] || '';
    return {
      id,
      name: file.name,
      mimeType: file.type || (isPdf ? 'application/pdf' : 'image/png'),
      size: file.size,
      dataBase64: base64,
      previewUrl: isImage ? dataUrl : undefined,
    };
  }

  if (file.size > MAX_TEXT_ATTACHMENT_BYTES) {
    throw new Error(`"${file.name}" exceeds the 2 MB limit for text and code attachments.`);
  }
  const textContent = await file.text();
  return {
    id,
    name: file.name,
    mimeType: file.type || 'text/plain',
    size: file.size,
    textContent,
  };
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [projects, setProjects] = useState<ProjectItem[]>(() => loadProjects());
  const [library, setLibrary] = useState<LibraryItem[]>(() => loadLibrary());
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadMemories());
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>(() => loadAgentRuns());
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>(() => loadFeedback());
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    () => loadConversations()[0]?.id ?? null
  );
  const [isShowingWelcome, setIsShowingWelcome] = useState(false);
  const [activeView, setActiveView] = useState<ActiveWorkspaceView>('chat');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [composerValue, setComposerValue] = useState('');
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [modelMode, setModelMode] = useState<ModelMode>(() => loadSettings().defaultModelMode);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentItem | null>(null);
  const [agentInitialGoal, setAgentInitialGoal] = useState('');

  const [isSidebarCollapsedDesktop, setIsSidebarCollapsedDesktop] = useState(false);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [verifyingMessageId, setVerifyingMessageId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  useEffect(() => {
    saveMemories(memories);
  }, [memories]);

  useEffect(() => {
    saveAgentRuns(agentRuns);
  }, [agentRuns]);

  useEffect(() => {
    saveFeedback(feedbackEntries);
  }, [feedbackEntries]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Firebase Auth listener & one-time Firestore hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user || !user.emailVerified) return;

      try {
        await ensureUserProfile(user);
        setSettings((prev) => ({
          ...prev,
          userName: user.displayName || prev.userName,
          userEmail: user.email || prev.userEmail,
        }));

        const [cloudMems, cloudConvs, cloudProjs, cloudFb] = await Promise.all([
          loadCloudMemories(user),
          loadCloudConversations(user),
          loadCloudProjects(user),
          loadCloudFeedback(user),
        ]);

        if (cloudMems.length > 0) {
          setMemories((local) => mergeCloudWithLocal(cloudMems, local, SEED_MEMORY_IDS));
        }
        if (cloudConvs.length > 0) {
          setConversations((local) => {
            const merged = mergeCloudWithLocal(cloudConvs, local, SEED_CONV_IDS);
            setActiveConversationId((curr) =>
              curr && merged.some((c) => c.id === curr) ? curr : merged[0]?.id ?? null
            );
            return merged;
          });
        }
        if (cloudProjs.length > 0) {
          setProjects((local) => mergeCloudWithLocal(cloudProjs, local, SEED_PROJECT_IDS));
        }
        if (cloudFb.length > 0) {
          setFeedbackEntries((local) => mergeCloudWithLocal(cloudFb, local, new Set()));
        }
      } catch (err) {
        console.error('Cloud hydration notice:', err);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveView('chat');
        setIsShowingWelcome(true);
        setActiveConversationId(null);
        setTimeout(() => composerInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setModelMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const activeModelObj = MODEL_MODES.find((m) => m.id === modelMode) ?? MODEL_MODES[0];

  const feedbackGuidance = useMemo(
    () => compileFeedbackGuidance(feedbackEntries),
    [feedbackEntries]
  );

  const totalMessagesCount = useMemo(
    () => conversations.reduce((sum, c) => sum + c.messages.length, 0),
    [conversations]
  );

  const streamAssistantTurn = useCallback(
    async (
      convSnapshot: Conversation,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
      toolUsed: ToolId | null,
      projectPrompt?: string
    ): Promise<string> => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let accumulatedText = '';
      let accumulatedThoughts = '';
      let collectedCitations: CitationSource[] = [];
      let retrievedRefs: RetrievedMemoryRef[] = [];

      // Semantic & prioritized memory retrieval without blocking chat startup
      let memoryContextForTurn = '';
      const latestUserQuery =
        historyMessages.filter((m) => m.role === 'user').slice(-1)[0]?.content || '';
      const trimmedQuery = latestUserQuery.trim();
      const isSimpleGreeting =
        /^(hi+|hello+|hey+|yo|hola|greetings|good\s+(morning|afternoon|evening)|thanks?|thank\s+you|ok(?:ay)?|how\s+are\s+you\??)[!.,?\s]*$/i.test(
          trimmedQuery
        );

      if (settings.memoryEnabled && memories.length > 0 && trimmedQuery && !isSimpleGreeting) {
        const hasCloudEmbeddings = memories.some(
          (m) => Array.isArray(m.embedding) && m.embedding.length > 128
        );
        const queryVec = hasCloudEmbeddings
          ? await Promise.race([
              generateMemoryEmbedding(trimmedQuery),
              new Promise<number[]>((resolve) =>
                setTimeout(() => resolve(computeLocalVector(trimmedQuery)), 400)
              ),
            ])
          : computeLocalVector(trimmedQuery);
        const ranked = retrieveRelevantMemories(trimmedQuery, memories, queryVec, 6);
        if (ranked.length > 0) {
          retrievedRefs = toRetrievedRefs(ranked);
          memoryContextForTurn = ranked
            .map(
              (r) =>
                `- [P${r.memory.priority ?? 3} · ${r.memory.category}] ${r.memory.title}: ${r.memory.content}`
            )
            .join('\n');
        }
      }

      const updateAssistantMsg = (patch: Partial<ChatMessage>) => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convSnapshot.id
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, ...patch } : m
                  ),
                }
              : c
          )
        );
      };

      if (retrievedRefs.length > 0) {
        updateAssistantMsg({ retrievedMemories: retrievedRefs });
      }

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyMessages.map((m) => ({
              role: m.role,
              content: m.content,
              attachments: m.attachments?.map((a) => ({
                name: a.name,
                mimeType: a.mimeType,
                dataBase64: a.dataBase64,
                textContent: a.textContent,
              })),
            })),
            modelMode,
            activeTool: toolUsed,
            projectPrompt: projectPrompt || '',
            memoryContext: memoryContextForTurn,
            customInstructions: settings.customInstructions,
            responseTone: settings.responseTone,
            feedbackGuidance,
            stream: settings.streamResponses,
          }),
        });

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || `Request failed with status ${response.status}`);
        }

        if (!settings.streamResponses) {
          const data = await response.json();
          accumulatedText = data.text || '';
          accumulatedThoughts = data.thoughts || '';
          collectedCitations = data.citations || [];
          updateAssistantMsg({
            content: accumulatedText,
            thoughts: accumulatedThoughts || undefined,
            citations: collectedCitations.length > 0 ? collectedCitations : undefined,
            retrievedMemories: retrievedRefs.length > 0 ? retrievedRefs : undefined,
            isStreaming: false,
          });
          if (firebaseUser && accumulatedText) {
            void upsertCloudMessage(firebaseUser, convSnapshot, {
              id: assistantMsgId,
              role: 'assistant',
              content: accumulatedText,
              timestamp: formatCurrentTime(),
              modelLabel: activeModelObj.label,
              toolUsed,
            });
          }
          return accumulatedText;
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('Streaming response body unavailable.');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            let eventName = 'message';
            let dataStr = '';

            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataStr += line.slice(5).trim();
              }
            }

            if (!dataStr) continue;
            let parsed: any;
            try {
              parsed = JSON.parse(dataStr);
            } catch {
              continue;
            }

            if (eventName === 'delta' && parsed.text) {
              accumulatedText += parsed.text;
              updateAssistantMsg({ content: accumulatedText, isStreaming: true });
            } else if (eventName === 'thought' && parsed.text) {
              accumulatedThoughts += parsed.text;
              updateAssistantMsg({ thoughts: accumulatedThoughts, isStreaming: true });
            } else if (eventName === 'citations' && Array.isArray(parsed.sources)) {
              collectedCitations = parsed.sources;
              updateAssistantMsg({ citations: collectedCitations });
            } else if (eventName === 'error') {
              throw new Error(parsed.error || 'Upstream Gemini streaming error.');
            }
          }
        }

        updateAssistantMsg({
          content: accumulatedText,
          thoughts: accumulatedThoughts || undefined,
          citations: collectedCitations.length > 0 ? collectedCitations : undefined,
          retrievedMemories: retrievedRefs.length > 0 ? retrievedRefs : undefined,
          isStreaming: false,
        });

        if (firebaseUser && accumulatedText) {
          void upsertCloudMessage(firebaseUser, convSnapshot, {
            id: assistantMsgId,
            role: 'assistant',
            content: accumulatedText,
            timestamp: formatCurrentTime(),
            modelLabel: activeModelObj.label,
            toolUsed,
          });
        }

        return accumulatedText;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          updateAssistantMsg({ isStreaming: false });
          return accumulatedText;
        }
        updateAssistantMsg({
          error: err?.message || 'Failed to generate response.',
          isStreaming: false,
        });
        return '';
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [
      modelMode,
      memories,
      settings.memoryEnabled,
      settings.customInstructions,
      settings.responseTone,
      settings.streamResponses,
      feedbackGuidance,
      firebaseUser,
      activeModelObj.label,
    ]
  );

  const handleSendMessage = async (
    overrideText?: string,
    overrideTool?: ToolId | null,
    overrideAttachments?: AttachmentItem[]
  ) => {
    const promptText = (overrideText !== undefined ? overrideText : composerValue).trim();
    const currentAttachments =
      overrideAttachments !== undefined
        ? overrideAttachments
        : overrideText !== undefined
        ? []
        : attachments;
    const toolForTurn = overrideTool !== undefined ? overrideTool : activeTool;

    if (!promptText && currentAttachments.length === 0) return;

    const nowTime = formatCurrentTime();
    const userMsg: ChatMessage = {
      id: makeId('msg-u'),
      role: 'user',
      content: promptText || 'Analyze attached files.',
      timestamp: nowTime,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const assistantMsgId = makeId('msg-a');
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: nowTime,
      modelLabel: activeModelObj.label,
      toolUsed: toolForTurn,
      isStreaming: true,
    };

    let targetConvId = activeConversationId;
    let historyForApi: ChatMessage[] = [];
    let projectIdForConv: string | null = activeProjectId;
    let isBrandNewConversation = false;
    let convSnapshot: Conversation;

    if (!targetConvId || isShowingWelcome) {
      isBrandNewConversation = true;
      targetConvId = makeId('conv');
      const initialTitle = promptText
        ? promptText.slice(0, 38)
        : currentAttachments[0]?.name || 'New Chat';
      convSnapshot = {
        id: targetConvId,
        title: initialTitle,
        pinned: false,
        projectId: projectIdForConv,
        updatedAt: Date.now(),
        messages: [userMsg, assistantPlaceholder],
      };
      historyForApi = [userMsg];
      setConversations((prev) => [convSnapshot, ...prev]);
      setActiveConversationId(targetConvId);
      setIsShowingWelcome(false);
      setActiveView('chat');
    } else {
      const existing = conversations.find((c) => c.id === targetConvId);
      projectIdForConv = existing?.projectId ?? null;
      historyForApi = [...(existing?.messages ?? []), userMsg];
      convSnapshot = {
        id: targetConvId,
        title: existing?.title || 'Conversation',
        pinned: existing?.pinned ?? false,
        projectId: projectIdForConv,
        updatedAt: Date.now(),
        messages: [...historyForApi, assistantPlaceholder],
      };
      setConversations((prev) =>
        prev.map((c) => (c.id === targetConvId ? convSnapshot : c))
      );
    }

    if (firebaseUser) {
      void upsertCloudMessage(firebaseUser, convSnapshot, userMsg);
    }

    if (overrideText === undefined) {
      setComposerValue('');
      setAttachments([]);
    }

    setTimeout(() => {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);

    const proj = projects.find((p) => p.id === projectIdForConv);
    const resultText = await streamAssistantTurn(
      convSnapshot,
      historyForApi,
      assistantMsgId,
      toolForTurn,
      proj?.systemPrompt
    );

    if (isBrandNewConversation && promptText.split(/\s+/).length >= 3) {
      fetch('/api/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.title) {
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== targetConvId) return c;
                const updated = { ...c, title: data.title };
                if (firebaseUser) void upsertCloudConversation(firebaseUser, updated);
                return updated;
              })
            );
          }
        })
        .catch(() => {});
    }

    return resultText;
  };

  const handleVerifyMessage = async (assistantMessageId: string) => {
    if (!activeConversation || verifyingMessageId) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
    if (idx === -1) return;

    const targetMsg = activeConversation.messages[idx];
    const precedingUser = activeConversation.messages
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === 'user');

    setVerifyingMessageId(assistantMessageId);
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: precedingUser?.content || '',
          response: targetMsg.content,
          context: targetMsg.retrievedMemories?.map((m) => m.title).join(', ') || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }
      const report: VerificationReport = data.verification;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMessageId ? { ...m, verification: report } : m
                ),
              }
            : c
        )
      );
    } catch (err: any) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMessageId
                    ? {
                        ...m,
                        verification: {
                          status: 'caution',
                          summary: err?.message || 'Unable to run verification.',
                          facts: [],
                          assumptions: [],
                          estimates: [],
                          uncertaintyNotes: ['External verification request did not complete.'],
                          calculationCheck: 'Not checked.',
                          verifiedAt: formatCurrentTime(),
                        },
                      }
                    : m
                ),
              }
            : c
        )
      );
    } finally {
      setVerifyingMessageId(null);
    }
  };

  const handleEditUserMessage = async (messageId: string, newContent: string) => {
    if (!activeConversation) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;

    const priorMessages = activeConversation.messages.slice(0, idx);
    const editedUserMsg: ChatMessage = {
      ...activeConversation.messages[idx],
      content: newContent,
      timestamp: formatCurrentTime(),
    };
    const assistantMsgId = makeId('msg-a');
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: formatCurrentTime(),
      modelLabel: activeModelObj.label,
      toolUsed: activeTool,
      isStreaming: true,
    };

    const nextHistory = [...priorMessages, editedUserMsg];
    const updatedConv: Conversation = {
      ...activeConversation,
      updatedAt: Date.now(),
      messages: [...nextHistory, assistantPlaceholder],
    };

    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? updatedConv : c))
    );

    if (firebaseUser) {
      void upsertCloudMessage(firebaseUser, updatedConv, editedUserMsg);
    }

    const proj = projects.find((p) => p.id === activeConversation.projectId);
    await streamAssistantTurn(
      updatedConv,
      nextHistory,
      assistantMsgId,
      activeTool,
      proj?.systemPrompt
    );
  };

  const handleRegenerateResponse = async (assistantMessageId: string) => {
    if (!activeConversation || isStreaming) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
    if (idx <= 0) return;

    const historyUpToUser = activeConversation.messages.slice(0, idx);
    const newAssistantId = makeId('msg-a');
    const assistantPlaceholder: ChatMessage = {
      id: newAssistantId,
      role: 'assistant',
      content: '',
      timestamp: formatCurrentTime(),
      modelLabel: activeModelObj.label,
      toolUsed: activeConversation.messages[idx].toolUsed ?? activeTool,
      isStreaming: true,
    };

    const updatedConv: Conversation = {
      ...activeConversation,
      updatedAt: Date.now(),
      messages: [...historyUpToUser, assistantPlaceholder],
    };

    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? updatedConv : c))
    );

    const proj = projects.find((p) => p.id === activeConversation.projectId);
    await streamAssistantTurn(
      updatedConv,
      historyUpToUser,
      newAssistantId,
      assistantPlaceholder.toolUsed ?? null,
      proj?.systemPrompt
    );
  };

  const handleFeedback = (msgId: string, value: 'up' | 'down', note?: string) => {
    if (!activeConversation) return;
    const targetMsg = activeConversation.messages.find((m) => m.id === msgId);
    const nextRating = note !== undefined ? value : targetMsg?.feedback === value ? null : value;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      feedback: nextRating,
                      feedbackNote: note !== undefined ? note : m.feedbackNote,
                    }
                  : m
              ),
            }
          : c
      )
    );

    if (nextRating) {
      const entry: FeedbackEntry = {
        id: makeId('fb'),
        conversationId: activeConversation.id,
        messageId: msgId,
        rating: nextRating,
        note: note?.trim() || undefined,
        modelLabel: targetMsg?.modelLabel,
        createdAt: formatCurrentTime(),
      };
      setFeedbackEntries((prev) => [entry, ...prev].slice(0, 50));
      if (firebaseUser) {
        void saveCloudFeedback(firebaseUser, entry);
      }
    }

    if (firebaseUser && targetMsg) {
      void upsertCloudMessage(firebaseUser, activeConversation, {
        ...targetMsg,
        feedback: nextRating,
      });
    }
  };

  const handleAddMemory = async (
    category: MemoryCategory,
    title: string,
    content: string,
    priority = 3
  ) => {
    const embedding = await generateMemoryEmbedding(`${title} ${content}`);
    const item: MemoryItem = {
      id: makeId('mem'),
      category,
      title,
      content,
      priority,
      embedding,
      updatedAt: formatCurrentTime(),
    };
    setMemories((prev) => [item, ...prev]);
    if (firebaseUser) {
      void upsertCloudMemory(firebaseUser, item);
    }
  };

  const handleUpdateMemory = async (
    id: string,
    category: MemoryCategory,
    title: string,
    content: string,
    priority = 3
  ) => {
    const embedding = await generateMemoryEmbedding(`${title} ${content}`);
    const updated: MemoryItem = {
      id,
      category,
      title,
      content,
      priority,
      embedding,
      updatedAt: formatCurrentTime(),
    };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (firebaseUser) {
      void upsertCloudMemory(firebaseUser, updated);
    }
  };

  const handleDeleteMemory = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (firebaseUser) {
      void deleteCloudMemory(firebaseUser, id);
    }
  };

  const handleSaveChatInsightToMemory = async (title: string, content: string) => {
    const duplicate = detectDuplicateMemory(title, content, memories);
    if (duplicate) {
      await handleUpdateMemory(
        duplicate.match.id,
        duplicate.match.category,
        title,
        content,
        Math.max(4, duplicate.match.priority ?? 3)
      );
      return;
    }
    await handleAddMemory('saved_facts', title, content, 4);
  };

  const handleAddAttachments = async (files: FileList) => {
    const list = Array.from(files).slice(0, 6);
    const settled = await Promise.allSettled(list.map(readFileAsAttachment));
    const parsed = settled
      .filter((r): r is PromiseFulfilledResult<AttachmentItem> => r.status === 'fulfilled')
      .map((r) => r.value);

    if (parsed.length === 0) return;
    setAttachments((prev) => [...prev, ...parsed].slice(0, 6));

    const hasImage = parsed.some((p) => p.mimeType.startsWith('image/'));
    const hasDoc = parsed.some((p) => !p.mimeType.startsWith('image/'));
    if (!activeTool) {
      if (hasImage && !hasDoc) setActiveTool('Image Understanding');
      else if (hasDoc) setActiveTool('Document Analysis');
    }
  };

  const handleSaveToLibrary = (
    title: string,
    language: string,
    content: string,
    kind: LibraryItem['kind']
  ) => {
    const item: LibraryItem = {
      id: makeId('lib'),
      title,
      kind,
      language,
      content,
      conversationTitle: activeConversation?.title || 'AI Workspace',
      savedAt: formatCurrentTime(),
    };
    setLibrary((prev) => [item, ...prev]);
  };

  const handleExportWorkspace = () => {
    const payload = JSON.stringify({ conversations, projects, library, memories }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-ai-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetWorkspace = () => {
    resetAllWorkspaceData();
    const freshConvs = loadConversations();
    setConversations(freshConvs);
    setProjects(loadProjects());
    setLibrary(loadLibrary());
    setMemories(loadMemories());
    setAgentRuns([]);
    setFeedbackEntries([]);
    const freshSettings = loadSettings();
    setSettings(freshSettings);
    setModelMode(freshSettings.defaultModelMode);
    setActiveConversationId(freshConvs[0]?.id ?? null);
    setIsShowingWelcome(false);
    setActiveView('chat');
  };

  const currentProject =
    activeConversation?.projectId
      ? projects.find((p) => p.id === activeConversation.projectId)
      : activeProjectId
      ? projects.find((p) => p.id === activeProjectId)
      : null;

  const headerTitle =
    activeView === 'chat'
      ? isShowingWelcome
        ? 'New Conversation'
        : activeConversation?.title || 'NEXUS AI'
      : activeView === 'agent'
      ? 'AI Agent Mode'
      : activeView === 'memory'
      ? 'Memory'
      : activeView === 'workspace'
      ? 'AI Workspace'
      : activeView === 'projects'
      ? 'Projects'
      : activeView === 'library'
      ? 'Library'
      : 'Settings';

  const surfaceBgClass =
    settings.themeContrast === 'obsidian' ? 'bg-surface-container-lowest' : 'bg-surface';

  const isSignedIn = authReady && Boolean(firebaseUser && firebaseUser.emailVerified);

  return (
    <div className={`min-h-screen flex overflow-x-hidden ${surfaceBgClass} text-on-surface`}>
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeView={activeView}
        isShowingWelcome={isShowingWelcome}
        searchQuery={searchQuery}
        userName={settings.userName}
        userEmail={firebaseUser?.email || settings.userEmail}
        isSignedIn={isSignedIn}
        isOpenMobile={isSidebarOpenMobile}
        isCollapsedDesktop={isSidebarCollapsedDesktop}
        searchInputRef={searchInputRef}
        onSearchChange={setSearchQuery}
        onSelectConversation={(id) => {
          setActiveConversationId(id);
          setIsShowingWelcome(false);
          setActiveView('chat');
        }}
        onNewChat={() => {
          setActiveView('chat');
          setIsShowingWelcome(true);
          setActiveProjectId(null);
          setTimeout(() => composerInputRef.current?.focus(), 20);
        }}
        onTogglePin={(id) =>
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== id) return c;
              const updated = { ...c, pinned: !c.pinned };
              if (firebaseUser) void upsertCloudConversation(firebaseUser, updated);
              return updated;
            })
          )
        }
        onDeleteConversation={(id) => {
          setConversations((prev) => {
            const next = prev.filter((c) => c.id !== id);
            if (activeConversationId === id) {
              setActiveConversationId(next[0]?.id ?? null);
              if (next.length === 0) setIsShowingWelcome(true);
            }
            return next;
          });
          if (firebaseUser) void deleteCloudConversation(firebaseUser, id);
        }}
        onChangeView={(view) => setActiveView(view)}
        onCollapseDesktop={() => setIsSidebarCollapsedDesktop(true)}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onExportWorkspace={handleExportWorkspace}
        onResetWorkspace={handleResetWorkspace}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* MAIN CONTENT SHELL */}
      <div className={`flex-1 min-w-0 flex flex-col justify-between ${surfaceBgClass}`}>
        {/* TOP UTILITY BAR */}
        <header className="sticky top-0 z-10 h-14 px-3 sm:px-4 md:px-6 flex items-center justify-between gap-3 bg-surface/85 backdrop-blur-md border-b border-outline-variant/50">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>

            {isSidebarCollapsedDesktop && (
              <button
                type="button"
                onClick={() => setIsSidebarCollapsedDesktop(false)}
                aria-label="Expand sidebar"
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  left_panel_open
                </span>
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <span className="font-title text-sm font-semibold text-on-surface truncate">
                {headerTitle}
              </span>
              {activeView === 'chat' && currentProject && (
                <>
                  <span className="text-on-surface-variant text-xs hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="font-label text-xs text-secondary truncate hidden sm:inline">
                    {currentProject.name}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* 6-Category Model Selector Dropdown */}
          <div className="relative shrink-0" ref={modelMenuRef}>
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={modelMenuOpen}
              onClick={(e) => {
                e.stopPropagation();
                setModelMenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:bg-surface-container-high text-xs font-medium text-on-surface transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-sm text-primary" aria-hidden="true">
                {activeModelObj.icon}
              </span>
              <span className="font-mono text-xs text-secondary">{activeModelObj.label}</span>
              <span className="material-symbols-outlined text-base text-on-surface-variant" aria-hidden="true">
                expand_more
              </span>
            </button>

            {modelMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-80 max-w-[90vw] p-1.5 rounded-xl bg-surface-container-high border border-outline-variant z-30 flex flex-col gap-0.5 max-h-[70vh] overflow-y-auto"
              >
                {MODEL_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setModelMode(m.id);
                      setModelMenuOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-lg text-left transition-colors ${
                      modelMode === m.id
                        ? 'bg-surface-container-highest text-on-surface'
                        : 'hover:bg-surface-container-highest/60 text-on-surface-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="material-symbols-outlined text-base text-primary shrink-0" aria-hidden="true">
                          {m.icon}
                        </span>
                        <span className="font-label text-sm font-medium text-on-surface truncate">
                          {m.label}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-secondary shrink-0">
                        {m.category}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1 leading-snug">{m.description}</p>
                    <div className="font-mono text-[11px] text-on-surface-variant/80 mt-1">
                      {m.capabilities}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* MAIN VIEWPORT */}
        {activeView === 'chat' && (
          <>
            <main className="flex-1 px-3 sm:px-4 md:px-6 py-6 sm:py-8">
              {isShowingWelcome || !activeConversation ? (
                <WelcomeScreen
                  userName={settings.userName}
                  onSelectStarter={(prompt, suggestedTool) => {
                    setComposerValue(prompt);
                    if (suggestedTool) setActiveTool(suggestedTool);
                    setTimeout(() => composerInputRef.current?.focus(), 20);
                  }}
                />
              ) : (
                <ChatMessageList
                  messages={activeConversation.messages}
                  showReasoningTrace={settings.showReasoningTrace}
                  compactMode={settings.compactMode}
                  fontSize={settings.fontSize}
                  autoSaveFacts={settings.autoSaveFacts}
                  verifyingMessageId={verifyingMessageId}
                  onCopyMessage={(content) => navigator.clipboard?.writeText(content)}
                  onEditUserMessage={handleEditUserMessage}
                  onRegenerateResponse={handleRegenerateResponse}
                  onVerifyMessage={handleVerifyMessage}
                  onSaveToMemory={handleSaveChatInsightToMemory}
                  onPreviewAttachment={(att) => setPreviewAttachment(att)}
                  onFeedback={handleFeedback}
                  onSaveToLibrary={(title, lang, content, kind, messageId) => {
                    handleSaveToLibrary(title, lang, content, kind);
                    if (kind === 'response') {
                      setConversations((prev) =>
                        prev.map((c) =>
                          c.id === activeConversation.id
                            ? {
                                ...c,
                                messages: c.messages.map((m) =>
                                  (messageId ? m.id === messageId : m.content === content)
                                    ? { ...m, bookmarked: true }
                                    : m
                                ),
                              }
                            : c
                        )
                      );
                    }
                  }}
                />
              )}
              <div ref={threadEndRef} />
            </main>

            <Composer
              value={composerValue}
              activeTool={activeTool}
              modelMode={modelMode}
              attachments={attachments}
              isStreaming={isStreaming}
              inputRef={composerInputRef}
              onChange={setComposerValue}
              onSelectTool={setActiveTool}
              onSelectModel={setModelMode}
              onAddAttachments={handleAddAttachments}
              onRemoveAttachment={(id) =>
                setAttachments((prev) => prev.filter((a) => a.id !== id))
              }
              onPreviewAttachment={(att) => setPreviewAttachment(att)}
              onSend={() => handleSendMessage()}
              onStopStreaming={() => abortControllerRef.current?.abort()}
              onOpenVoiceMode={() => setIsVoiceModalOpen(true)}
              onOpenAgentMode={() => {
                if (composerValue.trim()) {
                  setAgentInitialGoal(composerValue.trim());
                  setComposerValue('');
                }
                setActiveView('agent');
              }}
            />
          </>
        )}

        {activeView === 'agent' && (
          <main className="flex-1">
            <AgentModeView
              runs={agentRuns}
              initialGoal={agentInitialGoal}
              onSaveRun={(run) =>
                setAgentRuns((prev) => {
                  const exists = prev.some((r) => r.id === run.id);
                  return exists
                    ? prev.map((r) => (r.id === run.id ? run : r))
                    : [run, ...prev];
                })
              }
              onSendToChat={(title, content) => {
                const newId = makeId('conv');
                const now = formatCurrentTime();
                const conv: Conversation = {
                  id: newId,
                  title: title.slice(0, 42),
                  pinned: false,
                  updatedAt: Date.now(),
                  messages: [
                    {
                      id: makeId('msg-u'),
                      role: 'user',
                      content: title,
                      timestamp: now,
                    },
                    {
                      id: makeId('msg-a'),
                      role: 'assistant',
                      modelLabel: 'Nexus 4.5 Reasoning',
                      toolUsed: 'Agent Mode',
                      timestamp: now,
                      content,
                    },
                  ],
                };
                setConversations((prev) => [conv, ...prev]);
                setActiveConversationId(newId);
                setIsShowingWelcome(false);
                setActiveView('chat');
                if (firebaseUser) {
                  void upsertCloudMessage(firebaseUser, conv, conv.messages[0]);
                  void upsertCloudMessage(firebaseUser, conv, conv.messages[1]);
                }
              }}
              onSaveToWorkspace={(title, content) => {
                handleSaveToLibrary(title, 'markdown', content, 'research');
                setActiveView('workspace');
              }}
            />
          </main>
        )}

        {activeView === 'memory' && (
          <main className="flex-1">
            <MemoryView
              memories={memories}
              memoryEnabled={settings.memoryEnabled}
              isSignedIn={isSignedIn}
              userEmail={firebaseUser?.email || undefined}
              onSignIn={handleSignIn}
              onToggleMemoryEnabled={(enabled) =>
                setSettings((prev) => ({ ...prev, memoryEnabled: enabled }))
              }
              onAddMemory={handleAddMemory}
              onUpdateMemory={handleUpdateMemory}
              onDeleteMemory={handleDeleteMemory}
            />
          </main>
        )}

        {activeView === 'workspace' && (
          <main className="flex-1">
            <WorkspaceView
              library={library}
              projects={projects}
              conversations={conversations}
              activeProjectId={activeProjectId}
              onDeleteLibraryItem={(id) =>
                setLibrary((prev) => prev.filter((item) => item.id !== id))
              }
              onCreateProject={(name, description, systemPrompt) => {
                const newProj: ProjectItem = {
                  id: makeId('proj'),
                  name,
                  description,
                  systemPrompt,
                  createdAt: Date.now(),
                };
                setProjects((prev) => [newProj, ...prev]);
                if (firebaseUser) void upsertCloudProject(firebaseUser, newProj);
              }}
              onDeleteProject={(id) => {
                setProjects((prev) => prev.filter((p) => p.id !== id));
                if (firebaseUser) void deleteCloudProject(firebaseUser, id);
              }}
              onStartChatInProject={(projectId) => {
                setActiveProjectId(projectId);
                setIsShowingWelcome(true);
                setActiveView('chat');
                setTimeout(() => composerInputRef.current?.focus(), 20);
              }}
              onSelectConversation={(convId) => {
                setActiveConversationId(convId);
                setIsShowingWelcome(false);
                setActiveView('chat');
              }}
              onOpenInChat={(prompt, tool) => {
                setActiveView('chat');
                setIsShowingWelcome(true);
                setComposerValue(prompt);
                if (tool) setActiveTool(tool);
                setTimeout(() => composerInputRef.current?.focus(), 20);
              }}
            />
          </main>
        )}

        {activeView === 'projects' && (
          <main className="flex-1">
            <ProjectsView
              projects={projects}
              conversations={conversations}
              activeProjectId={activeProjectId}
              onCreateProject={(name, description, systemPrompt) => {
                const newProj: ProjectItem = {
                  id: makeId('proj'),
                  name,
                  description,
                  systemPrompt,
                  createdAt: Date.now(),
                };
                setProjects((prev) => [newProj, ...prev]);
                if (firebaseUser) void upsertCloudProject(firebaseUser, newProj);
              }}
              onDeleteProject={(id) => {
                setProjects((prev) => prev.filter((p) => p.id !== id));
                if (firebaseUser) void deleteCloudProject(firebaseUser, id);
              }}
              onStartChatInProject={(projectId) => {
                setActiveProjectId(projectId);
                setIsShowingWelcome(true);
                setActiveView('chat');
                setTimeout(() => composerInputRef.current?.focus(), 20);
              }}
              onSelectConversation={(convId) => {
                setActiveConversationId(convId);
                setIsShowingWelcome(false);
                setActiveView('chat');
              }}
            />
          </main>
        )}

        {activeView === 'library' && (
          <main className="flex-1">
            <LibraryView
              items={library}
              onDeleteItem={(id) => setLibrary((prev) => prev.filter((item) => item.id !== id))}
            />
          </main>
        )}

        {activeView === 'settings' && (
          <main className="flex-1">
            <SettingsView
              settings={settings}
              stats={{
                conversations: conversations.length,
                messages: totalMessagesCount,
                memories: memories.length,
                projects: projects.length,
                artifacts: library.length,
              }}
              onUpdateSettings={(patch) => {
                setSettings((prev) => ({ ...prev, ...patch }));
                if (patch.defaultModelMode) {
                  setModelMode(patch.defaultModelMode);
                }
              }}
              onOpenMemoryPage={() => setActiveView('memory')}
              onExportWorkspace={handleExportWorkspace}
              onClearChats={() => {
                setConversations([]);
                setActiveConversationId(null);
                setIsShowingWelcome(true);
                setActiveView('chat');
              }}
              onResetWorkspace={handleResetWorkspace}
            />
          </main>
        )}
      </div>

      <VoiceModeModal
        isOpen={isVoiceModalOpen}
        autoSpeak={settings.voiceAutoSpeak}
        voiceRate={settings.voiceRate}
        onClose={() => setIsVoiceModalOpen(false)}
        onSendVoicePrompt={async (text) => {
          const reply = await handleSendMessage(text, 'Voice Mode');
          return reply || '';
        }}
      />

      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
        onAskAboutAttachment={(prompt, tool) => {
          const targetAttachment = previewAttachment;
          setActiveView('chat');
          if (targetAttachment && (targetAttachment.dataBase64 || targetAttachment.textContent)) {
            handleSendMessage(prompt, tool, [targetAttachment]);
          } else {
            setComposerValue(prompt);
            setActiveTool(tool);
            setTimeout(() => composerInputRef.current?.focus(), 20);
          }
        }}
      />
    </div>
  );
}
