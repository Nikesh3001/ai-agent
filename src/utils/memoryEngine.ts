import { FeedbackEntry, MemoryCategory, MemoryItem, RetrievedMemoryRef } from '../types';

export function computeLocalVector(text: string, dims = 128): number[] {
  const vec = new Array<number>(dims).fill(0);
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  if (!normalized) return vec;

  const words = normalized.split(/\s+/).filter(Boolean);
  for (const w of words) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++) {
      h ^= w.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % dims] += 2.0;

    const padded = `_${w}_`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const tri = padded.slice(i, i + 3);
      let th = 2166136261;
      for (let j = 0; j < tri.length; j++) {
        th ^= tri.charCodeAt(j);
        th = Math.imul(th, 16777619);
      }
      vec[Math.abs(th) % dims] += 0.75;
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  const mag = Math.sqrt(norm);
  if (mag > 0) {
    for (let i = 0; i < dims; i++) vec[i] /= mag;
  }
  return vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function lexicalOverlap(query: string, target: string): number {
  const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'you', 'your']);
  const qTokens = new Set(
    query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && !stop.has(t))
  );
  if (qTokens.size === 0) return 0;
  const tLower = target.toLowerCase();
  let hits = 0;
  for (const tok of qTokens) {
    if (tLower.includes(tok)) hits++;
  }
  return hits / qTokens.size;
}

export async function generateMemoryEmbedding(text: string): Promise<number[]> {
  try {
    const res = await fetch('/api/memory/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: [text.slice(0, 4000)] }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.vectors) && Array.isArray(data.vectors[0]) && data.vectors[0].length > 0) {
        return data.vectors[0];
      }
    }
  } catch {
    // Fallback to deterministic local vector
  }
  return computeLocalVector(text);
}

const CATEGORY_WEIGHT: Record<MemoryCategory, number> = {
  personal: 0.08,
  preferences: 0.1,
  long_term: 0.07,
  recent_context: 0.09,
  saved_facts: 0.06,
};

export interface RankedMemory {
  memory: MemoryItem;
  score: number;
}

export function retrieveRelevantMemories(
  query: string,
  memories: MemoryItem[],
  queryEmbedding?: number[],
  maxResults = 6
): RankedMemory[] {
  if (memories.length === 0) return [];
  const qVec = queryEmbedding && queryEmbedding.length > 0 ? queryEmbedding : computeLocalVector(query);

  const scored = memories.map((mem) => {
    const memText = `${mem.title} ${mem.content}`;
    const memVec =
      mem.embedding && mem.embedding.length === qVec.length
        ? mem.embedding
        : computeLocalVector(memText, qVec.length);
    const semantic = Math.max(0, cosineSimilarity(qVec, memVec));
    const lexical = lexicalOverlap(query, memText);
    const priorityBoost = ((mem.priority ?? 3) - 1) * 0.04; // 0.00 to 0.16
    const catBoost = CATEGORY_WEIGHT[mem.category] ?? 0.05;
    const score = semantic * 0.55 + lexical * 0.35 + priorityBoost + catBoost;
    return { memory: mem, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Include top semantic matches plus high-priority preferences/personal memories if relevant
  return scored
    .filter((item, idx) => idx < 2 || item.score >= 0.22)
    .slice(0, maxResults);
}

export function toRetrievedRefs(ranked: RankedMemory[]): RetrievedMemoryRef[] {
  return ranked.map((r) => ({
    id: r.memory.id,
    title: r.memory.title,
    category: r.memory.category,
    score: Number(r.score.toFixed(2)),
  }));
}

export function detectDuplicateMemory(
  title: string,
  content: string,
  memories: MemoryItem[],
  excludeId?: string
): { match: MemoryItem; similarity: number } | null {
  const combined = `${title.trim()} ${content.trim()}`;
  if (!combined.trim()) return null;

  const candidateVec = computeLocalVector(combined);
  const normTitle = title.trim().toLowerCase();
  const normContent = content.trim().toLowerCase();

  let best: { match: MemoryItem; similarity: number } | null = null;

  for (const mem of memories) {
    if (excludeId && mem.id === excludeId) continue;

    if (mem.title.trim().toLowerCase() === normTitle || mem.content.trim().toLowerCase() === normContent) {
      return { match: mem, similarity: 1.0 };
    }

    const memText = `${mem.title} ${mem.content}`;
    const memVec = computeLocalVector(memText);
    const cos = cosineSimilarity(candidateVec, memVec);
    const lex = lexicalOverlap(combined, memText);
    const sim = cos * 0.6 + lex * 0.4;

    if (sim >= 0.72 && (!best || sim > best.similarity)) {
      best = { match: mem, similarity: Number(sim.toFixed(2)) };
    }
  }

  return best;
}

export function compileFeedbackGuidance(entries: FeedbackEntry[]): string {
  if (!entries || entries.length === 0) return '';
  const recentWithNotes = entries
    .filter((e) => e.note && e.note.trim())
    .slice(0, 6);

  const downCount = entries.filter((e) => e.rating === 'down').length;
  const upCount = entries.filter((e) => e.rating === 'up').length;

  const lines: string[] = [];
  if (recentWithNotes.length > 0) {
    for (const item of recentWithNotes) {
      lines.push(
        `- [${item.rating === 'up' ? 'Preferred' : 'Avoid / Improve'}] ${item.note!.trim()}`
      );
    }
  }
  if (downCount > upCount && downCount >= 2) {
    lines.push('- User has flagged prior inaccuracies or gaps: double-check claims, state assumptions explicitly, and verify step-by-step.');
  }
  return lines.join('\n');
}
