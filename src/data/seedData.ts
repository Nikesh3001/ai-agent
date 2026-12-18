import {
  Conversation,
  LibraryItem,
  MemoryCategory,
  MemoryItem,
  ModelMode,
  ProjectItem,
  ToolId,
  UserSettings,
} from '../types';

export interface ToolDefinition {
  id: ToolId;
  title: ToolId;
  description: string;
  icon: string;
  colorClass: string;
}

export const AI_TOOLS: ToolDefinition[] = [
  {
    id: 'Web Search',
    title: 'Web Search',
    description: 'Live web results with inline citations.',
    icon: 'travel_explore',
    colorClass: 'text-secondary',
  },
  {
    id: 'Deep Research',
    title: 'Deep Research',
    description: 'Multi-step synthesis across sources.',
    icon: 'science',
    colorClass: 'text-secondary',
  },
  {
    id: 'Advanced Reasoning',
    title: 'Advanced Reasoning',
    description: 'Extended step-by-step verification.',
    icon: 'neurology',
    colorClass: 'text-primary',
  },
  {
    id: 'Image Generation',
    title: 'Image Generation',
    description: 'Create high-resolution visual concepts.',
    icon: 'image',
    colorClass: 'text-tertiary',
  },
  {
    id: 'Image Understanding',
    title: 'Image Understanding',
    description: 'Inspect diagrams, UI, and photos.',
    icon: 'image_search',
    colorClass: 'text-primary',
  },
  {
    id: 'Data Analysis',
    title: 'Data Analysis',
    description: 'Query CSVs, tables, and trend charts.',
    icon: 'analytics',
    colorClass: 'text-secondary',
  },
  {
    id: 'Code Execution',
    title: 'Code Execution',
    description: 'Run Python in an isolated sandbox.',
    icon: 'terminal',
    colorClass: 'text-secondary',
  },
  {
    id: 'Document Analysis',
    title: 'Document Analysis',
    description: 'Summarize PDFs and extract clauses.',
    icon: 'description',
    colorClass: 'text-primary',
  },
  {
    id: 'Voice Mode',
    title: 'Voice Mode',
    description: 'Full-screen real-time voice dialogue.',
    icon: 'graphic_eq',
    colorClass: 'text-primary',
  },
  {
    id: 'Agent Mode',
    title: 'Agent Mode',
    description: 'Autonomous multi-step task execution.',
    icon: 'smart_toy',
    colorClass: 'text-secondary',
  },
];

export interface StarterPromptCard {
  title: string;
  description: string;
  prompt: string;
  icon: string;
  iconColor: string;
  suggestedTool?: ToolId;
}

export const STARTER_PROMPTS: StarterPromptCard[] = [
  {
    title: 'Distributed cache architecture',
    description: 'Design a consistent hashing ring with failover handling.',
    prompt: 'Design a consistent hashing ring for our distributed Redis cache.',
    icon: 'arrow_outward',
    iconColor: 'text-primary',
    suggestedTool: 'Advanced Reasoning',
  },
  {
    title: 'Run Deep Research',
    description: 'Synthesize benchmarks on local vector databases with citations.',
    prompt: 'Synthesize recent benchmarks on local vector databases.',
    icon: 'science',
    iconColor: 'text-secondary',
    suggestedTool: 'Deep Research',
  },
  {
    title: 'Code & refactor',
    description: 'Implement an async token-bucket rate limiter with tests.',
    prompt: 'Write a token-bucket rate limiter in Python asyncio.',
    icon: 'code',
    iconColor: 'text-secondary',
    suggestedTool: 'Code Execution',
  },
  {
    title: 'Analyze documents',
    description: 'Extract action items and risks from uploaded PDFs.',
    prompt: 'Summarize key risks from the Q4 engineering review PDF.',
    icon: 'description',
    iconColor: 'text-primary',
    suggestedTool: 'Document Analysis',
  },
];

export interface ModelCategoryDef {
  id: ModelMode;
  category: string;
  label: string;
  description: string;
  capabilities: string;
  icon: string;
}

export const MODEL_MODES: ModelCategoryDef[] = [
  {
    id: 'fast',
    category: 'Fast',
    label: 'Nexus 4.5 Fast',
    description: 'Low-latency synthesis for quick lookups, drafts, and rapid iteration.',
    capabilities: 'Instant speed · Concise Q&A',
    icon: 'bolt',
  },
  {
    id: 'balanced',
    category: 'Balanced',
    label: 'Nexus 4.5 Balanced',
    description: 'Everyday versatility balancing depth, clarity, and response time.',
    capabilities: 'General intelligence · Multimodal',
    icon: 'tune',
  },
  {
    id: 'reasoning',
    category: 'Advanced Reasoning',
    label: 'Nexus 4.5 Reasoning',
    description: 'Extended step-by-step verification for systems design and logic.',
    capabilities: 'Deep thinking · Proof verification',
    icon: 'neurology',
  },
  {
    id: 'coding',
    category: 'Coding',
    label: 'Nexus 4.5 Coder',
    description: 'Engineered for full-stack architecture, refactoring, and test suites.',
    capabilities: 'Code synthesis · Debugging',
    icon: 'terminal',
  },
  {
    id: 'creative',
    category: 'Creative',
    label: 'Nexus 4.5 Creative',
    description: 'Expressive product copy, visual concepts, and narrative exploration.',
    capabilities: 'Ideation · Visual & editorial craft',
    icon: 'palette',
  },
  {
    id: 'research',
    category: 'Research',
    label: 'Nexus 4.5 Research',
    description: 'Grounded web synthesis with inline citations and comparative tables.',
    capabilities: 'Web grounding · Multi-source briefs',
    icon: 'travel_explore',
  },
];

export const MEMORY_CATEGORIES: Array<{
  id: MemoryCategory;
  label: string;
  description: string;
  icon: string;
}> = [
  {
    id: 'personal',
    label: 'Personal Information',
    description: 'Role, team context, and working timezone.',
    icon: 'person',
  },
  {
    id: 'preferences',
    label: 'User Preferences',
    description: 'Formatting, language defaults, and style guidelines.',
    icon: 'sliders',
  },
  {
    id: 'long_term',
    label: 'Long-Term Memory',
    description: 'Persistent architecture standards and stack choices.',
    icon: 'memory',
  },
  {
    id: 'recent_context',
    label: 'Recent Context',
    description: 'Active initiatives and current sprint priorities.',
    icon: 'history',
  },
  {
    id: 'saved_facts',
    label: 'Saved Facts',
    description: 'Explicit facts pinned for reference across chats.',
    icon: 'bookmark',
  },
];

export const INITIAL_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    category: 'personal',
    title: 'Engineering Lead · Distributed Platform',
    content: 'Elena Lin leads backend infrastructure & caching systems (Pacific Time).',
    updatedAt: 'Today',
  },
  {
    id: 'mem-2',
    category: 'preferences',
    title: 'Python & TypeScript idioms',
    content: 'Prefer strict type annotations, dataclasses/interfaces, and concise production-ready examples.',
    updatedAt: '2 days ago',
  },
  {
    id: 'mem-3',
    category: 'long_term',
    title: 'Core infrastructure stack',
    content: 'Primary production stack uses Redis Cluster, Python asyncio microservices, PostgreSQL, and React + TypeScript.',
    updatedAt: '5 days ago',
  },
  {
    id: 'mem-4',
    category: 'recent_context',
    title: 'Q4 peak-load readiness initiative',
    content: 'Currently focused on consistent hashing vnodes, ingress load shedding, and p99 latency budgets under 250ms.',
    updatedAt: 'Today',
  },
  {
    id: 'mem-5',
    category: 'saved_facts',
    title: 'SLO latency target',
    content: 'Edge API gateway p99 target is <= 120ms for authenticated cache reads.',
    updatedAt: 'Yesterday',
  },
];

export const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-distributed-systems',
    name: 'Distributed Systems',
    description: 'Core cache topology, sharding protocols, and failover verification.',
    systemPrompt:
      'Focus on high-availability distributed systems patterns, p99 latency budgets, and failure-mode analysis.',
    createdAt: Date.now() - 86400000 * 6,
  },
  {
    id: 'proj-q4-platform',
    name: 'Q4 Engineering Review',
    description: 'Architecture audits, throughput targets, and service reliability risks.',
    systemPrompt:
      'Prioritize pragmatic architecture trade-offs, operational blast radius, and measurable SLAs.',
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'proj-launch-ops',
    name: 'Product Launch Ops',
    description: 'Launch readiness checklists, telemetry criteria, and stakeholder briefs.',
    systemPrompt:
      'Provide crisp, executive-ready engineering and launch readiness summaries with clear ownership.',
    createdAt: Date.now() - 86400000,
  },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-distributed-cache',
    title: 'Distributed Cache Design',
    pinned: true,
    projectId: 'proj-distributed-systems',
    updatedAt: Date.now() - 1000 * 60 * 5,
    messages: [
      {
        id: 'msg-cache-u1',
        role: 'user',
        content:
          'We need to prevent hot-key bottlenecks in our distributed cache cluster. Should we use consistent hashing with virtual nodes, and what does a clean Python ring implementation look like?',
        timestamp: '10:41 AM',
      },
      {
        id: 'msg-cache-a1',
        role: 'assistant',
        modelLabel: 'Nexus 4.5 Reasoning',
        timestamp: '10:41 AM',
        content: [
          'Yes — consistent hashing with **virtual nodes (vnodes)** is the right baseline. Assigning 100–200 virtual positions per physical node keeps key distribution balanced within ~5% variance and limits key movement to `1/N` when scaling.',
          '',
          '- **Smooth rebalancing:** Adding a node only migrates keys from its immediate clockwise neighbors.',
          '- **Hot-key mitigation:** Pair the ring with a short-lived local L1 cache or salted key suffixes for read-heavy spikes.',
          '',
          '```python:consistent_ring.py',
          'import bisect',
          'import hashlib',
          '',
          'class HashRing:',
          '    def __init__(self, nodes: list[str], vnodes: int = 128):',
          '        self.vnodes = vnodes',
          '        self.ring: list[int] = []',
          '        self.node_map: dict[int, str] = {}',
          '        for node in nodes:',
          '            self.add_node(node)',
          '',
          '    def _hash(self, key: str) -> int:',
          '        return int(hashlib.blake2b(key.encode(), digest_size=8).hexdigest(), 16)',
          '',
          '    def add_node(self, node: str) -> None:',
          '        for i in range(self.vnodes):',
          '            h = self._hash(f"{node}#{i}")',
          '            bisect.insort(self.ring, h)',
          '            self.node_map[h] = node',
          '',
          '    def get_node(self, key: str) -> str:',
          '        idx = bisect.bisect_right(self.ring, self._hash(key)) % len(self.ring)',
          '        return self.node_map[self.ring[idx]]',
          '```',
          '',
          'Want me to benchmark this ring distribution across 100K synthetic keys or add weighted vnodes for heterogeneous instances?',
        ].join('\n'),
      },
    ],
  },
  {
    id: 'conv-q4-review',
    title: 'Q4 Architecture Review',
    pinned: true,
    projectId: 'proj-q4-platform',
    updatedAt: Date.now() - 1000 * 60 * 60 * 2,
    messages: [
      {
        id: 'msg-q4-u1',
        role: 'user',
        content:
          'Summarize the highest-leverage reliability improvements we should prioritize ahead of Q4 peak traffic.',
        timestamp: '09:15 AM',
      },
      {
        id: 'msg-q4-a1',
        role: 'assistant',
        modelLabel: 'Nexus 4.5 Reasoning',
        timestamp: '09:15 AM',
        content: [
          'For Q4 peak load readiness, focus on three isolation boundaries that contain cascading latency spikes before they saturate worker pools:',
          '',
          '1. **Adaptive load shedding at ingress:** Reject non-critical background jobs once downstream p99 exceeds `250ms` rather than queuing unbounded retries.',
          '2. **Per-tenant connection pooling:** Split high-throughput enterprise traffic onto dedicated read-replica pools so noisy neighbors cannot exhaust shared descriptors.',
          '3. **Idempotent async outbox:** Move webhook fan-out out of request handlers into bounded retry queues with exponential backoff and jitter.',
          '',
          '| Priority | Component | Expected Impact | Target Window |',
          '| --- | --- | --- | --- |',
          '| P0 | Ingress circuit breakers | Prevents retry storms | Week 1–2 |',
          '| P1 | Read-replica isolation | Stabilizes p99 under 4x load | Week 3 |',
          '| P1 | Webhook outbox worker | Cuts checkout latency by 35% | Week 4 |',
        ].join('\n'),
      },
    ],
  },
  {
    id: 'conv-rate-limiter',
    title: 'Asyncio Rate Limiter',
    pinned: false,
    projectId: 'proj-distributed-systems',
    updatedAt: Date.now() - 1000 * 60 * 60 * 5,
    messages: [
      {
        id: 'msg-rl-u1',
        role: 'user',
        content: 'Write a clean token-bucket rate limiter in Python asyncio with burst support.',
        timestamp: 'Yesterday',
      },
      {
        id: 'msg-rl-a1',
        role: 'assistant',
        modelLabel: 'Nexus 4.5 Coder',
        timestamp: 'Yesterday',
        toolUsed: 'Code Execution',
        content: [
          'Here is a monotonic-clock **TokenBucket** implementation safe for concurrent `asyncio` coroutines without busy-waiting:',
          '',
          '```python:token_bucket.py',
          'import asyncio',
          'import time',
          '',
          'class TokenBucket:',
          '    def __init__(self, rate: float, capacity: float):',
          '        self.rate = rate',
          '        self.capacity = capacity',
          '        self.tokens = capacity',
          '        self.updated_at = time.monotonic()',
          '        self._lock = asyncio.Lock()',
          '',
          '    async def acquire(self, tokens: float = 1.0) -> None:',
          '        while True:',
          '            async with self._lock:',
          '                now = time.monotonic()',
          '                elapsed = now - self.updated_at',
          '                self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)',
          '                self.updated_at = now',
          '                if self.tokens >= tokens:',
          '                    self.tokens -= tokens',
          '                    return',
          '                wait_for = (tokens - self.tokens) / self.rate',
          '            await asyncio.sleep(wait_for)',
          '```',
          '',
          'Using `time.monotonic()` prevents clock skew from breaking refill calculations during NTP adjustments.',
        ].join('\n'),
      },
    ],
  },
  {
    id: 'conv-sqlite-vec',
    title: 'SQLite Vector Index',
    pinned: false,
    projectId: null,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24,
    messages: [
      {
        id: 'msg-vec-u1',
        role: 'user',
        content:
          'When does an embedded SQLite vector index make sense versus standing up a dedicated vector service?',
        timestamp: '2 days ago',
      },
      {
        id: 'msg-vec-a1',
        role: 'assistant',
        modelLabel: 'Nexus 4.5 Balanced',
        timestamp: '2 days ago',
        content: [
          'Embedded vector search (such as `sqlite-vec` or DiskANN-backed local indexes) is ideal up to roughly **100K–500K embeddings** per node when you value single-file transactional consistency over distributed sharding.',
          '',
          '- **Choose embedded SQLite when:** You need atomic metadata + vector filtering in one ACID transaction, local desktop/edge deployment, or sub-10ms co-located reads.',
          '- **Move to a dedicated service when:** Corpus size exceeds single-node RAM/NVMe budgets, write QPS saturates SQLite WAL concurrency, or multiple stateless pods require a shared mutable index.',
        ].join('\n'),
      },
    ],
  },
  {
    id: 'conv-launch-brief',
    title: 'Product Launch Brief',
    pinned: false,
    projectId: 'proj-launch-ops',
    updatedAt: Date.now() - 1000 * 60 * 60 * 48,
    messages: [
      {
        id: 'msg-lb-u1',
        role: 'user',
        content: 'Draft a concise engineering readiness checklist for Friday’s Nexus Workspace beta rollout.',
        timestamp: '3 days ago',
      },
      {
        id: 'msg-lb-a1',
        role: 'assistant',
        modelLabel: 'Nexus 4.5 Balanced',
        timestamp: '3 days ago',
        content: [
          '### Beta Rollout Readiness Checklist',
          '',
          '- **Feature Flagging:** Cohort gated at 10% internal + 5% design partners with instant rollback switch.',
          '- **Streaming Backpressure:** Verify SSE heartbeat keepalives and graceful client abort handling on navigation.',
          '- **Observability:** Alert thresholds configured for elevated `429` or `5xx` error rates across `/api/chat`.',
          '- **Support Runbook:** Escalation owner assigned for Friday 08:00–18:00 PT launch window.',
        ].join('\n'),
      },
    ],
  },
];

export const INITIAL_LIBRARY: LibraryItem[] = [
  {
    id: 'lib-hash-ring',
    title: 'consistent_ring.py',
    kind: 'snippet',
    language: 'python',
    conversationTitle: 'Distributed Cache Design',
    savedAt: 'Today',
    content: [
      'import bisect',
      'import hashlib',
      '',
      'class HashRing:',
      '    def __init__(self, nodes: list[str], vnodes: int = 128):',
      '        self.vnodes = vnodes',
      '        self.ring: list[int] = []',
      '        self.node_map: dict[int, str] = {}',
      '        for node in nodes:',
      '            self.add_node(node)',
      '',
      '    def _hash(self, key: str) -> int:',
      '        return int(hashlib.blake2b(key.encode(), digest_size=8).hexdigest(), 16)',
      '',
      '    def add_node(self, node: str) -> None:',
      '        for i in range(self.vnodes):',
      '            h = self._hash(f"{node}#{i}")',
      '            bisect.insort(self.ring, h)',
      '            self.node_map[h] = node',
      '',
      '    def get_node(self, key: str) -> str:',
      '        idx = bisect.bisect_right(self.ring, self._hash(key)) % len(self.ring)',
      '        return self.node_map[self.ring[idx]]',
    ].join('\n'),
  },
  {
    id: 'lib-token-bucket',
    title: 'token_bucket.py',
    kind: 'snippet',
    language: 'python',
    conversationTitle: 'Asyncio Rate Limiter',
    savedAt: 'Yesterday',
    content: [
      'import asyncio',
      'import time',
      '',
      'class TokenBucket:',
      '    def __init__(self, rate: float, capacity: float):',
      '        self.rate = rate',
      '        self.capacity = capacity',
      '        self.tokens = capacity',
      '        self.updated_at = time.monotonic()',
      '        self._lock = asyncio.Lock()',
    ].join('\n'),
  },
  {
    id: 'lib-doc-q4-rfc',
    title: 'Q4_Cache_Failover_RFC.md',
    kind: 'document',
    language: 'markdown',
    conversationTitle: 'Q4 Architecture Review',
    savedAt: 'Today',
    content: [
      '# Q4 Cache Failover & Hot-Key Isolation RFC',
      '',
      '## Objective',
      'Eliminate single-shard saturation during 4x seasonal traffic spikes while maintaining sub-120ms p99 reads.',
      '',
      '## Proposed Architecture',
      '- Consistent hashing ring with 128 virtual nodes per Redis shard',
      '- Local in-process L1 LRU cache (TTL 15s) for top 0.5% hot keys',
      '- Circuit breaker shedding non-critical analytics writes at 85% pool utilization',
    ].join('\n'),
  },
  {
    id: 'lib-research-vec',
    title: 'Local Vector Index Benchmark Brief',
    kind: 'research',
    language: 'markdown',
    conversationTitle: 'SQLite Vector Index',
    savedAt: '2 days ago',
    content: [
      '### Benchmark Summary (100K x 768d float32)',
      '- Embedded SQLite WAL + vector index: 4.8ms median p50, 9.2ms p99 local read',
      '- Dedicated cluster service over VPC: 11.4ms median p50 (network hop included)',
      '- Recommendation: Keep embedded index for per-tenant edge workloads under 500K vectors.',
    ].join('\n'),
  },
  {
    id: 'lib-data-latency',
    title: 'cache_p99_telemetry.csv',
    kind: 'dataset',
    language: 'csv',
    conversationTitle: 'Distributed Cache Design',
    savedAt: 'Today',
    content: [
      'window,p50_ms,p95_ms,p99_ms,hit_ratio',
      '08:00,12,34,68,97.2',
      '10:00,14,41,82,96.8',
      '12:00,19,58,114,95.4',
      '14:00,16,47,91,96.5',
      '16:00,13,38,74,97.1',
    ].join('\n'),
  },
  {
    id: 'lib-visual-ring',
    title: 'consistent_hashing_topology.svg',
    kind: 'visual',
    language: 'svg',
    conversationTitle: 'Distributed Cache Design',
    savedAt: 'Today',
    prompt: 'Consistent hashing ring topology with virtual nodes and L1 hot-key shield',
    content: `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="360" rx="16" fill="#0E0E11"/>
  <circle cx="320" cy="180" r="110" fill="none" stroke="#4A4455" stroke-width="2" stroke-dasharray="6 6"/>
  <circle cx="320" cy="180" r="110" fill="none" stroke="#7C3AED" stroke-width="3" stroke-dasharray="140 560"/>
  <circle cx="320" cy="70" r="18" fill="#1F1F22" stroke="#D2BBFF" stroke-width="2"/>
  <text x="320" y="74" text-anchor="middle" fill="#E4E1E6" font-family="monospace" font-size="11">N1</text>
  <circle cx="430" cy="180" r="18" fill="#1F1F22" stroke="#ADC6FF" stroke-width="2"/>
  <text x="430" y="184" text-anchor="middle" fill="#E4E1E6" font-family="monospace" font-size="11">N2</text>
  <circle cx="320" cy="290" r="18" fill="#1F1F22" stroke="#4EDEA3" stroke-width="2"/>
  <text x="320" y="294" text-anchor="middle" fill="#E4E1E6" font-family="monospace" font-size="11">N3</text>
  <circle cx="210" cy="180" r="18" fill="#1F1F22" stroke="#FFB784" stroke-width="2"/>
  <text x="210" y="184" text-anchor="middle" fill="#E4E1E6" font-family="monospace" font-size="11">N4</text>
  <rect x="248" y="152" width="144" height="56" rx="10" fill="#1F1F22" stroke="#4A4455"/>
  <text x="320" y="176" text-anchor="middle" fill="#D2BBFF" font-family="sans-serif" font-size="12" font-weight="600">Hash Ring (128 vnodes)</text>
  <text x="320" y="195" text-anchor="middle" fill="#CCC3D8" font-family="monospace" font-size="11">Variance ~4.2%</text>
</svg>`,
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  userName: 'Elena Lin',
  userEmail: 'elena.lin@nexus-workspace.io',
  language: 'English (US)',
  themeContrast: 'charcoal',
  compactMode: false,
  fontSize: 'default',
  defaultModelMode: 'balanced',
  streamResponses: true,
  showReasoningTrace: true,
  customInstructions: '',
  responseTone: 'balanced',
  memoryEnabled: true,
  autoSaveFacts: true,
  voiceAutoSpeak: true,
  voiceRate: 1.0,
  voiceName: '',
};
