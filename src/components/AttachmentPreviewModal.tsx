import React, { useEffect, useMemo, useState } from 'react';
import { AttachmentItem, ToolId } from '../types';

interface AttachmentPreviewModalProps {
  attachment: AttachmentItem | null;
  onClose: () => void;
  onAskAboutAttachment: (prompt: string, tool: ToolId) => void;
}

export const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
  attachment,
  onClose,
  onAskAboutAttachment,
}) => {
  const [question, setQuestion] = useState('');

  const pdfBlobUrl = useMemo(() => {
    if (!attachment || attachment.mimeType !== 'application/pdf' || !attachment.dataBase64) {
      return null;
    }
    try {
      const byteChars = atob(attachment.dataBase64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }, [attachment]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  useEffect(() => {
    if (!attachment) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const isImage = attachment.mimeType.startsWith('image/');
  const isPdf = attachment.mimeType === 'application/pdf';
  const defaultTool: ToolId = isImage ? 'Image Understanding' : 'Document Analysis';

  const handleSubmitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = question.trim() || `Analyze ${attachment.name} and summarize the key points.`;
    onAskAboutAttachment(prompt, defaultTool);
    setQuestion('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${attachment.name}`}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-xl bg-surface-container border border-outline-variant flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-lg text-secondary shrink-0" aria-hidden="true">
              {isImage ? 'image' : isPdf ? 'picture_as_pdf' : 'description'}
            </span>
            <span className="font-title text-sm font-semibold text-on-surface truncate">
              {attachment.name}
            </span>
            <span className="font-mono text-xs text-on-surface-variant shrink-0 tabular-nums">
              {(attachment.size / 1024).toFixed(1)} KB
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-5 bg-surface-container-lowest flex items-center justify-center">
          {isImage && attachment.previewUrl ? (
            <img
              src={attachment.previewUrl}
              alt={attachment.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[54vh] rounded-lg object-contain"
            />
          ) : isPdf && pdfBlobUrl ? (
            <iframe
              src={pdfBlobUrl}
              title={attachment.name}
              className="w-full h-[54vh] rounded-lg border border-outline-variant bg-surface"
            />
          ) : attachment.textContent ? (
            <pre className="w-full max-h-[54vh] overflow-auto p-4 rounded-lg bg-surface-container border border-outline-variant font-mono text-xs text-on-surface leading-relaxed">
              <code>{attachment.textContent.slice(0, 15000)}</code>
            </pre>
          ) : (
            <div className="text-center py-10 flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-3xl text-on-surface-variant" aria-hidden="true">
                draft
              </span>
              <p className="text-sm text-on-surface-variant">
                Preview unavailable for saved metadata. Re-attach the file to inspect contents.
              </p>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmitQuestion}
          className="p-4 bg-surface-container-low border-t border-outline-variant flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask a question about ${attachment.name}...`}
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => {
              onAskAboutAttachment(
                `Provide a concise executive summary and key insights for ${attachment.name}.`,
                defaultTool
              );
              onClose();
            }}
            className="px-3.5 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors whitespace-nowrap"
          >
            AI Summary
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors whitespace-nowrap"
          >
            Ask AI
          </button>
        </form>
      </div>
    </div>
  );
};
