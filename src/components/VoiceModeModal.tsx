import React, { useEffect, useRef, useState } from 'react';

interface VoiceModeModalProps {
  isOpen: boolean;
  autoSpeak: boolean;
  voiceRate: number;
  onClose: () => void;
  onSendVoicePrompt: (text: string) => Promise<string>;
}

const WAVEFORM_BARS = [0.35, 0.7, 0.5, 0.95, 0.6, 0.85, 0.45, 0.9, 0.55, 0.75, 0.4, 0.65];

export const VoiceModeModal: React.FC<VoiceModeModalProps> = ({
  isOpen,
  autoSpeak,
  voiceRate,
  onClose,
  onSendVoicePrompt,
}) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'muted' | 'thinking' | 'speaking'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [replyText, setReplyText] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [tick, setTick] = useState(0);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (!isOpen) {
      recognitionRef.current?.stop?.();
      window.speechSynthesis?.cancel?.();
      setStatus('idle');
      setIsMuted(false);
      setEditingTranscript(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(Boolean(SR));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || (status !== 'listening' && status !== 'speaking' && status !== 'thinking')) {
      return;
    }
    const id = setInterval(() => setTick((t) => t + 1), 160);
    return () => clearInterval(id);
  }, [isOpen, status]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.speechSynthesis?.cancel?.();
        recognitionRef.current?.stop?.();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleStopSpeaking = () => {
    window.speechSynthesis?.cancel?.();
    setStatus(isMuted ? 'muted' : 'idle');
  };

  const submitVoiceText = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscript(clean);
    setEditingTranscript(false);
    setStatus('thinking');
    setReplyText('');

    const reply = await onSendVoicePrompt(clean);
    setReplyText(reply);

    if (autoSpeak && 'speechSynthesis' in window && reply) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(reply.replace(/[#`*]/g, ''));
        utterance.rate = voiceRate || 1.0;
        utterance.onstart = () => setStatus('speaking');
        utterance.onend = () => setStatus(isMuted ? 'muted' : 'idle');
        utterance.onerror = () => setStatus(isMuted ? 'muted' : 'idle');
        window.speechSynthesis.speak(utterance);
        return;
      } catch {
        // fallback to idle
      }
    }
    setStatus(isMuted ? 'muted' : 'idle');
  };

  const handleToggleMic = () => {
    if (isMuted) {
      setIsMuted(false);
      setStatus('idle');
      return;
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
      return;
    }

    if (status === 'listening') {
      recognitionRef.current?.stop?.();
      setStatus('idle');
      return;
    }

    window.speechSynthesis?.cancel?.();
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalText = '';
    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalText += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      setTranscript((finalText || interim).trim());
    };

    recognition.onerror = () => setStatus('idle');
    recognition.onend = () => {
      if (finalText.trim()) {
        submitVoiceText(finalText.trim());
      } else {
        setStatus('idle');
      }
    };

    recognitionRef.current = recognition;
    setTranscript('');
    setEditingTranscript(false);
    setStatus('listening');
    recognition.start();
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      recognitionRef.current?.stop?.();
      setStatus('muted');
    } else {
      setStatus('idle');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Voice dialogue mode"
      className="fixed inset-0 z-50 bg-surface-container-lowest/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
    >
      <div className="flex items-center justify-between max-w-3xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-lg text-on-primary-container" aria-hidden="true">
              graphic_eq
            </span>
          </div>
          <div>
            <div className="font-headline text-base font-semibold text-on-surface">
              NEXUS AI Voice
            </div>
            <div className="font-mono text-xs text-secondary capitalize">
              Mic: {isMuted ? 'Muted' : status}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            window.speechSynthesis?.cancel?.();
            recognitionRef.current?.stop?.();
            onClose();
          }}
          aria-label="End voice conversation"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container border border-outline-variant text-sm text-on-surface hover:bg-error-container hover:text-error transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            call_end
          </span>
          <span>End conversation</span>
        </button>
      </div>

      <div className="max-w-2xl w-full mx-auto flex flex-col items-center text-center gap-8 my-auto">
        {/* Animated Audio Orb + Frequency Bars */}
        <div className="flex flex-col items-center gap-6">
          <div className="relative flex items-center justify-center">
            <div
              className={`w-36 h-36 sm:w-40 sm:h-40 rounded-full border border-primary/40 bg-primary-container/20 flex items-center justify-center transition-transform duration-200 ${
                status === 'listening'
                  ? 'scale-110 ring-4 ring-primary/30'
                  : status === 'thinking'
                  ? 'scale-105 ring-4 ring-secondary/30 animate-pulse'
                  : status === 'speaking'
                  ? 'scale-105 ring-4 ring-success/30'
                  : ''
              }`}
            >
              <div className="w-24 h-24 rounded-full bg-primary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-4xl text-on-primary-container" aria-hidden="true">
                  {isMuted
                    ? 'mic_off'
                    : status === 'listening'
                    ? 'mic'
                    : status === 'thinking'
                    ? 'neurology'
                    : status === 'speaking'
                    ? 'volume_up'
                    : 'graphic_eq'}
                </span>
              </div>
            </div>
          </div>

          <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
            {WAVEFORM_BARS.map((base, idx) => {
              const active = status === 'listening' || status === 'speaking' || status === 'thinking';
              const factor = active ? 0.4 + ((Math.sin(tick + idx * 0.9) + 1) / 2) * 0.6 : 0.2;
              const heightPx = Math.round(8 + base * factor * 28);
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPx}px` }}
                  className={`w-1.5 rounded-full transition-all duration-150 ${
                    status === 'speaking'
                      ? 'bg-success'
                      : status === 'thinking'
                      ? 'bg-secondary'
                      : isMuted
                      ? 'bg-outline-variant'
                      : 'bg-primary'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Live Transcription & Correction + Reply */}
        <div className="flex flex-col gap-3 min-h-[110px] w-full items-center">
          {transcript && !editingTranscript && (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <p className="font-body text-base text-on-surface-variant">“{transcript}”</p>
              {status !== 'thinking' && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscriptDraft(transcript);
                    setEditingTranscript(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-secondary hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">
                    edit
                  </span>
                  <span>Correct</span>
                </button>
              )}
            </div>
          )}

          {editingTranscript && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (transcriptDraft.trim()) {
                  submitVoiceText(transcriptDraft.trim());
                }
              }}
              className="w-full max-w-lg flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-primary"
            >
              <input
                type="text"
                value={transcriptDraft}
                onChange={(e) => setTranscriptDraft(e.target.value)}
                aria-label="Edit voice transcription"
                className="flex-1 bg-transparent border-0 px-2 py-1 text-sm text-on-surface focus:outline-none focus:ring-0"
              />
              <button
                type="button"
                onClick={() => setEditingTranscript(false)}
                className="px-2.5 py-1 rounded text-xs text-on-surface-variant hover:text-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-primary-container text-on-primary-container text-xs font-medium hover:bg-primary hover:text-on-primary"
              >
                Resend
              </button>
            </form>
          )}

          {replyText ? (
            <p className="font-body text-lg leading-relaxed text-on-surface max-h-48 overflow-y-auto px-4">
              {replyText}
            </p>
          ) : (
            <p className="font-body text-sm sm:text-base text-on-surface-variant">
              {isMuted
                ? 'Microphone is muted. Unmute or type a message below.'
                : status === 'listening'
                ? 'Listening… speak naturally and pause when finished.'
                : status === 'thinking'
                ? 'Synthesizing response…'
                : speechSupported
                ? 'Tap Speak to start talking, or type a prompt below.'
                : 'Live browser speech recognition is unavailable here. Type below to continue voice dialogue.'}
            </p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualInput.trim() && status !== 'thinking') {
              const text = manualInput.trim();
              setManualInput('');
              submitVoiceText(text);
            }
          }}
          className="w-full max-w-lg flex items-center gap-2 p-2 rounded-full bg-surface-container border border-outline-variant"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Or type to send in Voice Mode..."
            className="flex-1 bg-transparent border-0 px-3 py-1.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
          />
          <button
            type="submit"
            disabled={!manualInput.trim() || status === 'thinking'}
            aria-label="Send voice text"
            className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface hover:bg-surface-container-highest disabled:opacity-50 inline-flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              arrow_upward
            </span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pb-4">
        <button
          type="button"
          onClick={handleToggleMute}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-full font-label text-sm font-medium border transition-colors ${
            isMuted
              ? 'bg-surface-container-high border-primary text-primary'
              : 'bg-surface-container border-outline-variant text-on-surface hover:bg-surface-container-high'
          }`}
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            {isMuted ? 'mic_off' : 'mic_none'}
          </span>
          <span>{isMuted ? 'Unmute' : 'Mute'}</span>
        </button>

        {status === 'speaking' && (
          <button
            type="button"
            onClick={handleStopSpeaking}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full font-label text-sm font-medium bg-surface-container-high border border-outline-variant text-on-surface hover:text-error transition-colors"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              volume_off
            </span>
            <span>Interrupt</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleMic}
          disabled={status === 'thinking' || isMuted}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-label text-sm font-medium transition-colors disabled:opacity-50 ${
            status === 'listening'
              ? 'bg-error-container text-error border border-error/40'
              : 'bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary'
          }`}
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            {status === 'listening' ? 'stop' : 'mic'}
          </span>
          <span>{status === 'listening' ? 'Stop Listening' : 'Speak'}</span>
        </button>
      </div>
    </div>
  );
};
