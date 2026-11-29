'use client';

import { MessageSquare, Send } from 'lucide-react';
import { getUi } from '@/lib/i18n';
import { AssistantResponse, Language } from '@/types/hawasaathi';

interface AssistantSectionProps {
  lang: Language;
  question: string;
  assistantLoading: boolean;
  assistantReply: AssistantResponse | null;
  assistantResetNotice: string | null;
  onQuestionChange: (val: string) => void;
  onAskAssistant: (promptText?: string) => void;
}

export function AssistantSection({
  lang,
  question,
  assistantLoading,
  assistantReply,
  assistantResetNotice,
  onQuestionChange,
  onAskAssistant,
}: AssistantSectionProps) {
  const ui = getUi(lang);

  return (
    <section
      aria-labelledby="assistant-heading"
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
    >
      <h2
        id="assistant-heading"
        className="flex items-center gap-2 text-base font-bold"
      >
        <MessageSquare
          className="h-4 w-4 text-[var(--brand-racing-orange)]"
          aria-hidden="true"
        />
        {ui.assistantTitle}
      </h2>
      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
        {ui.assistantSubtitle}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {ui.assistantQuickPrompts.map((qp) => (
          <button
            key={qp}
            type="button"
            disabled={assistantLoading}
            onClick={() => onAskAssistant(qp)}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
          >
            {qp}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAskAssistant();
        }}
        className="mt-3 flex gap-2"
      >
        <label htmlFor="assistant-input" className="sr-only">
          {ui.assistantTitle}
        </label>
        <input
          id="assistant-input"
          type="text"
          maxLength={400}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder={ui.assistantPlaceholder}
          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
        />
        <button
          type="submit"
          disabled={assistantLoading || !question.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand-racing-orange)] px-4 py-2 text-sm font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {assistantLoading ? ui.assistantSending : ui.assistantSend}
        </button>
      </form>

      {assistantResetNotice && !assistantReply && (
        <p
          role="status"
          data-testid="assistant-reset-notice"
          className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-xs text-[var(--text-secondary)]"
        >
          {assistantResetNotice}
        </p>
      )}

      {assistantReply && (
        <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold">
              {ui.assistantModes[assistantReply.mode]}
            </span>
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed">
            {assistantReply.answer}
          </p>
          {assistantReply.citations.length > 0 && (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              <strong>{ui.assistantCitations}:</strong>{' '}
              {assistantReply.citations.join(' • ')}
            </p>
          )}
          {assistantReply.sources &&
            assistantReply.sources.some((s) => Boolean(s.url)) && (
              <div
                data-testid="assistant-source-links"
                className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs"
              >
                {assistantReply.sources
                  .filter((s) => Boolean(s.url))
                  .map((s) => (
                    <a
                      key={s.id}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)]"
                    >
                      {s.title}
                    </a>
                  ))}
              </div>
            )}
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {assistantReply.disclaimer}
          </p>
        </div>
      )}
    </section>
  );
}
