import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ChatMessage,
  Conversation,
  FeedbackEntry,
  MemoryCategory,
  MemoryItem,
  ProjectItem,
} from '../types';

export function sanitizeDocId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function isVerifiedUser(user: User | null): user is User {
  return Boolean(user && user.uid && user.emailVerified);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const displayName = (user.displayName || user.email?.split('@')[0] || 'Nexus User').slice(0, 120);
  const email = (user.email || 'user@example.com').slice(0, 254);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudMemories(user: User): Promise<MemoryItem[]> {
  if (!isVerifiedUser(user)) return [];
  const uid = sanitizeDocId(user.uid, 'user');
  const path = `users/${uid}/memories`;

  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        category: (data.category as MemoryCategory) || 'saved_facts',
        title: String(data.title || 'Untitled'),
        content: String(data.content || ''),
        priority: typeof data.priority === 'number' ? data.priority : 3,
        embedding: Array.isArray(data.embedding) ? data.embedding : undefined,
        updatedAt: 'Synced',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudMemory(user: User, memory: MemoryItem): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const memId = sanitizeDocId(memory.id, 'mem');
  const path = `users/${uid}/memories/${memId}`;
  const ref = doc(db, 'users', uid, 'memories', memId);

  const safeTitle = memory.title.trim().slice(0, 160) || 'Memory';
  const safeContent = memory.content.trim().slice(0, 4000) || 'Empty';
  const safePriority = Math.min(5, Math.max(1, Math.round(memory.priority ?? 3)));
  const safeEmbedding = Array.isArray(memory.embedding)
    ? memory.embedding.filter((n) => typeof n === 'number' && Number.isFinite(n)).slice(0, 4096)
    : undefined;

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        category: memory.category,
        title: safeTitle,
        content: safeContent,
        priority: safePriority,
        ...(safeEmbedding ? { embedding: safeEmbedding } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        category: memory.category,
        title: safeTitle,
        content: safeContent,
        priority: safePriority,
        ...(safeEmbedding ? { embedding: safeEmbedding } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudMemory(user: User, memoryId: string): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const memId = sanitizeDocId(memoryId, 'mem');
  const path = `users/${uid}/memories/${memId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudConversations(user: User): Promise<Conversation[]> {
  if (!isVerifiedUser(user)) return [];
  const uid = sanitizeDocId(user.uid, 'user');
  const convPath = `users/${uid}/conversations`;

  try {
    const q = query(collection(db, convPath), orderBy('updatedAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    const results: Conversation[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      const msgPath = `users/${uid}/conversations/${d.id}/messages`;
      const msgSnap = await getDocs(query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(50)));
      const messages: ChatMessage[] = msgSnap.docs.map((md) => {
        const m = md.data();
        return {
          id: md.id,
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.content || ''),
          timestamp: String(m.timestampLabel || 'Synced'),
          modelLabel: typeof m.modelLabel === 'string' ? m.modelLabel : undefined,
          toolUsed: typeof m.toolUsed === 'string' ? (m.toolUsed as any) : null,
          feedback: m.feedback === 'up' || m.feedback === 'down' ? m.feedback : null,
        };
      });

      results.push({
        id: d.id,
        title: String(data.title || 'Untitled Chat'),
        pinned: Boolean(data.pinned),
        projectId: typeof data.projectId === 'string' ? data.projectId : null,
        updatedAt: Date.now(),
        messages,
      });
    }

    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, convPath);
  }
}

export async function upsertCloudConversation(
  user: User,
  conversation: Conversation
): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const convId = sanitizeDocId(conversation.id, 'conv');
  const path = `users/${uid}/conversations/${convId}`;
  const ref = doc(db, 'users', uid, 'conversations', convId);

  const safeTitle = conversation.title.trim().slice(0, 200) || 'Untitled Chat';
  const safeProjectId = conversation.projectId
    ? sanitizeDocId(conversation.projectId, 'proj')
    : null;

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title: safeTitle,
        pinned: Boolean(conversation.pinned),
        projectId: safeProjectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        pinned: Boolean(conversation.pinned),
        projectId: safeProjectId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudMessage(
  user: User,
  conversation: Conversation,
  message: ChatMessage
): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const convId = sanitizeDocId(conversation.id, 'conv');
  const msgId = sanitizeDocId(message.id, 'msg');

  // Ensure parent conversation document exists before writing child message (required by firestore.rules)
  await upsertCloudConversation(user, conversation);

  const path = `users/${uid}/conversations/${convId}/messages/${msgId}`;
  const ref = doc(db, 'users', uid, 'conversations', convId, 'messages', msgId);
  const safeContent = message.content.trim().slice(0, 40000) || '...';

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        role: message.role,
        content: safeContent,
        timestampLabel: (message.timestamp || '').slice(0, 40),
        ...(message.modelLabel ? { modelLabel: message.modelLabel.slice(0, 80) } : {}),
        toolUsed: message.toolUsed ? message.toolUsed.slice(0, 80) : null,
        feedback: message.feedback ?? null,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        content: safeContent,
        feedback: message.feedback ?? null,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudConversation(user: User, conversationId: string): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const convId = sanitizeDocId(conversationId, 'conv');
  const path = `users/${uid}/conversations/${convId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', convId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudProjects(user: User): Promise<ProjectItem[]> {
  if (!isVerifiedUser(user)) return [];
  const uid = sanitizeDocId(user.uid, 'user');
  const path = `users/${uid}/projects`;

  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Project'),
        description: String(data.description || ''),
        systemPrompt: String(data.systemPrompt || ''),
        createdAt: Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudProject(user: User, project: ProjectItem): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const projId = sanitizeDocId(project.id, 'proj');
  const path = `users/${uid}/projects/${projId}`;
  const ref = doc(db, 'users', uid, 'projects', projId);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        name: project.name.trim().slice(0, 160) || 'Project',
        description: project.description.trim().slice(0, 500),
        systemPrompt: project.systemPrompt.trim().slice(0, 4000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: project.name.trim().slice(0, 160) || 'Project',
        description: project.description.trim().slice(0, 500),
        systemPrompt: project.systemPrompt.trim().slice(0, 4000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudProject(user: User, projectId: string): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const projId = sanitizeDocId(projectId, 'proj');
  const path = `users/${uid}/projects/${projId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudFeedback(user: User, entry: FeedbackEntry): Promise<void> {
  if (!isVerifiedUser(user)) return;
  const uid = sanitizeDocId(user.uid, 'user');
  const fbId = sanitizeDocId(entry.id, 'fb');
  const path = `users/${uid}/feedback/${fbId}`;
  const ref = doc(db, 'users', uid, 'feedback', fbId);

  try {
    await setDoc(ref, {
      ownerId: uid,
      conversationId: sanitizeDocId(entry.conversationId, 'conv'),
      messageId: sanitizeDocId(entry.messageId, 'msg'),
      rating: entry.rating,
      ...(entry.note ? { note: entry.note.trim().slice(0, 1000) } : {}),
      ...(entry.modelLabel ? { modelLabel: entry.modelLabel.slice(0, 80) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudFeedback(user: User): Promise<FeedbackEntry[]> {
  if (!isVerifiedUser(user)) return [];
  const uid = sanitizeDocId(user.uid, 'user');
  const path = `users/${uid}/feedback`;

  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(25)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        conversationId: String(data.conversationId || ''),
        messageId: String(data.messageId || ''),
        rating: data.rating === 'down' ? 'down' : 'up',
        note: typeof data.note === 'string' ? data.note : undefined,
        modelLabel: typeof data.modelLabel === 'string' ? data.modelLabel : undefined,
        createdAt: 'Synced',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
