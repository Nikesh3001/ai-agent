import React, { useState } from 'react';
import {
  sanitizeFilename,
  sanitizeSvgMarkup,
  sanitizeSvgToDataUrl,
  toSafeHttpUrl,
} from '../utils/security';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
  fontSize?: 'default' | 'comfortable';
  onSaveSnippet?: (title: string, language: string, code: string, kind: 'snippet' | 'visual') => void;
}

type BlockNode =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'blockquote'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'code'; language: string; filename?: string; code: string };

function parseBlocks(markdown: string): BlockNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```([^\s:]*)(?::(.+))?\s*$/);
    if (fenceMatch) {
      const language = (fenceMatch[1] || 'text').trim();
      const filename = fenceMatch[2]?.trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].startsWith('```')) {
        i++;
      }
      blocks.push({
        type: 'code',
        language,
        filename,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Table
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|/.test(lines[i + 1].trim())
    ) {
      const parseRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2; // Skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join(' ') });
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !lines[i].match(/^#{1,4}\s+/) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('> ') &&
      !(lines[i].trim().startsWith('|') && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim()))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  // Split on inline code `...`, bold **...**, italic *...*, and markdown links [label](url)
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[13px] px-1.5 py-0.5 rounded-sm bg-surface-container-high text-secondary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-on-surface">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={idx} className="italic text-on-surface">
          {part.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      const safeHref = toSafeHttpUrl(linkMatch[2]);
      if (!safeHref) return <React.Fragment key={idx}>{linkMatch[1]}</React.Fragment>;
      return (
        <a
          key={idx}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-secondary underline decoration-secondary/40 hover:decoration-secondary transition-colors"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function runJavaScriptInSandbox(code: string, timeoutMs = 2000): Promise<{ ok: boolean; logs: string[]; error?: string }> {
  return new Promise((resolve) => {
    if (code.length > 50_000) {
      resolve({ ok: false, logs: [], error: 'Code block exceeds 50 KB sandbox limit.' });
      return;
    }
    const workerSource = `
      self.onmessage = function(e) {
        const logs = [];
        let totalChars = 0;
        const pushLog = (line) => {
          if (logs.length >= 200 || totalChars >= 16000) return;
          const str = String(line).slice(0, 2000);
          totalChars += str.length;
          logs.push(str);
        };
        const fmt = (v) => {
          if (typeof v === 'string') return v;
          try { return JSON.stringify(v); } catch { return String(v); }
        };
        const safeConsole = {
          log: (...args) => pushLog(args.map(fmt).join(' ')),
          warn: (...args) => pushLog('[warn] ' + args.map(fmt).join(' ')),
          error: (...args) => pushLog('[error] ' + args.map(fmt).join(' ')),
          info: (...args) => pushLog(args.map(fmt).join(' ')),
        };
        try {
          const fn = new Function(
            'console',
            'fetch',
            'XMLHttpRequest',
            'WebSocket',
            'EventSource',
            'importScripts',
            'indexedDB',
            'caches',
            'BroadcastChannel',
            'navigator',
            '"use strict";\\n' + e.data
          );
          const ret = fn(safeConsole, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
          if (ret !== undefined) {
            pushLog('=> ' + fmt(ret));
          }
          self.postMessage({ ok: true, logs });
        } catch (err) {
          self.postMessage({
            ok: false,
            logs,
            error: err && err.message ? err.message : String(err),
          });
        }
      };
    `;
    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        logs: [],
        error: `Execution timed out after ${timeoutMs}ms.`,
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(ev.data);
    };

    worker.onerror = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        logs: [],
        error: ev.message || 'Sandbox execution failed.',
      });
    };

    worker.postMessage(code);
  });
}

const CodeBlockView: React.FC<{
  language: string;
  filename?: string;
  code: string;
  onSaveSnippet?: (title: string, language: string, code: string, kind: 'snippet' | 'visual') => void;
}> = ({ language, filename, code, onSaveSnippet }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showSvgSource, setShowSvgSource] = useState(false);
  const [runLoading, setRunLoading] = useState(false);
  const [runOutput, setRunOutput] = useState<{ ok: boolean; text: string } | null>(null);

  const normalizedLang = language.toLowerCase();
  const isRunnableJs = normalizedLang === 'javascript' || normalizedLang === 'js';
  const isJson = normalizedLang === 'json';

  const svgDataUrl = normalizedLang === 'svg' ? sanitizeSvgToDataUrl(code) : null;
  const headerTitle = filename || (language && language !== 'text' ? language : 'code');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadSvg = () => {
    const safeSvg = sanitizeSvgMarkup(code);
    if (!safeSvg) return;
    const blob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const cleanName = sanitizeFilename(filename || 'nexus-visual-concept.svg', 'nexus-visual-concept');
    a.download = cleanName.endsWith('.svg') ? cleanName : `${cleanName}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    if (!onSaveSnippet) return;
    onSaveSnippet(
      headerTitle === 'code' ? 'Saved snippet' : headerTitle,
      language || 'text',
      code,
      svgDataUrl ? 'visual' : 'snippet'
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleRunCode = async () => {
    if (isJson) {
      try {
        const parsed = JSON.parse(code);
        const summary = Array.isArray(parsed)
          ? `Valid JSON array (${parsed.length} items).`
          : typeof parsed === 'object' && parsed !== null
          ? `Valid JSON object (${Object.keys(parsed).length} keys).`
          : `Valid JSON value (${typeof parsed}).`;
        setRunOutput({ ok: true, text: summary });
      } catch (err: any) {
        setRunOutput({ ok: false, text: err?.message || 'Invalid JSON syntax.' });
      }
      return;
    }

    if (!isRunnableJs) return;
    setRunLoading(true);
    const res = await runJavaScriptInSandbox(code);
    setRunLoading(false);
    if (res.ok) {
      setRunOutput({
        ok: true,
        text: res.logs.length > 0 ? res.logs.join('\n') : 'Executed cleanly (no console output).',
      });
    } else {
      const combined = [...res.logs, `Error: ${res.error || 'Execution failed'}`].join('\n');
      setRunOutput({ ok: false, text: combined });
    }
  };

  if (svgDataUrl) {
    return (
      <div className="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden">
        <div className="px-4 py-2 bg-surface-container border-b border-outline-variant flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-on-surface-variant truncate">
            {filename || 'visual_concept.svg'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSvgSource((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                {showSvgSource ? 'image' : 'code'}
              </span>
              <span>{showSvgSource ? 'Preview' : 'SVG'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                download
              </span>
              <span>Download</span>
            </button>
            {onSaveSnippet && (
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  {saved ? 'bookmark_added' : 'bookmark_add'}
                </span>
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
            )}
          </div>
        </div>
        {showSvgSource ? (
          <pre className="p-4 overflow-x-auto font-mono text-[13px] text-on-surface leading-relaxed">
            <code>{code}</code>
          </pre>
        ) : (
          <div className="p-4 bg-surface-container-lowest flex items-center justify-center">
            <img
              src={svgDataUrl}
              alt="Generated visual concept"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[420px] rounded-md object-contain"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden">
      <div className="px-4 py-1.5 bg-surface-container border-b border-outline-variant flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-on-surface-variant truncate">{headerTitle}</span>
        <div className="flex items-center gap-1 shrink-0">
          {(isRunnableJs || isJson) && (
            <button
              type="button"
              onClick={handleRunCode}
              disabled={runLoading}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-secondary hover:bg-surface-container-high hover:text-on-surface transition-colors duration-100 whitespace-nowrap disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {isJson ? 'check_circle' : 'play_arrow'}
              </span>
              <span className="font-label text-xs font-medium">
                {runLoading ? 'Running…' : isJson ? 'Validate JSON' : 'Run JS'}
              </span>
            </button>
          )}
          {onSaveSnippet && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-100 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {saved ? 'bookmark_added' : 'bookmark_add'}
              </span>
              <span className="font-label text-xs font-medium">{saved ? 'Saved' : 'Save'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-100 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              {copied ? 'check' : 'content_copy'}
            </span>
            <span className="font-label text-xs font-medium">{copied ? 'Copied' : 'Copy code'}</span>
          </button>
        </div>
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[13px] text-on-surface leading-relaxed">
        <code>{code}</code>
      </pre>
      {runOutput && (
        <div
          className={`px-4 py-2.5 border-t border-outline-variant text-xs font-mono whitespace-pre-wrap ${
            runOutput.ok
              ? 'bg-surface-container-low text-success'
              : 'bg-error-container/30 text-error'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1 text-[11px] text-on-surface-variant">
            <span>{isJson ? 'JSON Validator' : 'Isolated Web Worker Output'}</span>
            <button
              type="button"
              onClick={() => setRunOutput(null)}
              className="hover:text-on-surface"
            >
              Clear
            </button>
          </div>
          {runOutput.text}
        </div>
      )}
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  isStreaming,
  fontSize = 'default',
  onSaveSnippet,
}) => {
  const blocks = parseBlocks(content);
  const proseSizeClass =
    fontSize === 'comfortable'
      ? 'text-[17px] leading-[28px]'
      : 'text-[16px] leading-[26px]';

  if (blocks.length === 0 && isStreaming) {
    return (
      <div className="flex items-center gap-2 text-on-surface-variant text-base py-1">
        <span className="inline-block w-2 h-4 bg-primary animate-pulse" aria-hidden="true" />
        <span className="text-sm font-mono text-on-surface-variant">Thinking…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => {
        const isLast = index === blocks.length - 1;
        const cursor =
          isStreaming && isLast ? (
            <span className="inline-block w-2 h-4 bg-primary align-middle ml-1 animate-pulse" aria-hidden="true" />
          ) : null;

        switch (block.type) {
          case 'heading': {
            const sizeClass =
              block.level === 1
                ? 'text-[22px] leading-[28px]'
                : block.level === 2
                ? 'text-[18px] leading-[24px]'
                : 'text-[16px] leading-[22px]';
            return (
              <h3 key={index} className={`font-headline font-semibold text-on-surface ${sizeClass} mt-1`}>
                {renderInline(block.text)}
                {cursor}
              </h3>
            );
          }

          case 'paragraph':
            return (
              <p key={index} className={`font-body ${proseSizeClass} text-on-surface max-w-prose text-pretty`}>
                {renderInline(block.text)}
                {cursor}
              </p>
            );

          case 'ul':
            return (
              <ul key={index} className="flex flex-col gap-1.5 list-disc pl-6 text-on-surface-variant max-w-prose">
                {block.items.map((item, idx) => (
                  <li key={idx} className={`font-body ${proseSizeClass} text-pretty`}>
                    {renderInline(item)}
                    {isLast && idx === block.items.length - 1 ? cursor : null}
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={index} className="flex flex-col gap-1.5 list-decimal pl-6 text-on-surface-variant max-w-prose">
                {block.items.map((item, idx) => (
                  <li key={idx} className={`font-body ${proseSizeClass} text-pretty`}>
                    {renderInline(item)}
                    {isLast && idx === block.items.length - 1 ? cursor : null}
                  </li>
                ))}
              </ol>
            );

          case 'blockquote':
            return (
              <blockquote
                key={index}
                className="px-4 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant text-[15px] leading-[24px] max-w-prose"
              >
                {renderInline(block.text)}
                {cursor}
              </blockquote>
            );

          case 'table':
            return (
              <div key={index} className="rounded-lg border border-outline-variant overflow-x-auto bg-surface-container-lowest">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container border-b border-outline-variant">
                      {block.headers.map((h, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-2.5 font-label text-xs font-medium text-on-surface-variant whitespace-nowrap"
                        >
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-surface-container/50 transition-colors">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-2.5 font-body text-sm text-on-surface tabular-nums"
                          >
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'code':
            return (
              <div key={index} className="flex flex-col gap-2">
                <CodeBlockView
                  language={block.language}
                  filename={block.filename}
                  code={block.code}
                  onSaveSnippet={onSaveSnippet}
                />
                {cursor}
              </div>
            );
        }
      })}
    </div>
  );
};
