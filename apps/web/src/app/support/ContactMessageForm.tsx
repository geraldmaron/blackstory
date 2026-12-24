'use client';

/**
 * Direct contact message form + 1-tap copy email utility for `/support`.
 */
import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faCopy, faPaperPlane } from '@fortawesome/free-solid-svg-icons';

void React;

const TOPIC_OPTIONS = [
  { id: 'general', label: 'General question' },
  { id: 'feedback', label: 'App or site feedback' },
  { id: 'memorial_or_record', label: 'Suggest a name or record' },
  { id: 'partnership', label: 'Press or partnership' },
  { id: 'accessibility_privacy', label: 'Accessibility or privacy' },
] as const;

export function CopyEmailButton({ address }: { readonly address: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard unavailable in restricted context.
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="ds-support__copy-btn"
      aria-label={`Copy ${address}`}
    >
      <FontAwesomeIcon icon={copied ? faCheck : faCopy} aria-hidden="true" />
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

export function ContactMessageForm() {
  const [topic, setTopic] = useState<string>('general');
  const [name, setName] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [errorText, setErrorText] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setStatus('error');
      setErrorText('Please write at least 10 characters so we know how to help.');
      return;
    }

    setStatus('submitting');
    setErrorText('');
    try {
      const res = await fetch('/support/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          name: name.trim() || undefined,
          replyEmail: replyEmail.trim() || undefined,
          message: trimmed,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
        setStatus('error');
        setErrorText(
          data.detail || 'Could not send right now. You can email gerald@blackstory.app directly.',
        );
        return;
      }
      setStatus('sent');
      setMessage('');
    } catch {
      setStatus('error');
      setErrorText('Network error. You can email gerald@blackstory.app directly.');
    }
  };

  if (status === 'sent') {
    return (
      <div className="ds-support__sent" role="status" aria-live="polite">
        <p className="ds-support__sent-title">Message received.</p>
        <p className="ds-trust-note">
          Thank you for writing. Gerald reads every note personally and replies when an email is
          included.
        </p>
        <button type="button" className="ds-support__copy-btn" onClick={() => setStatus('idle')}>
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className="ds-support__form" onSubmit={(e) => void handleSubmit(e)} noValidate>
      <div className="ds-support__field">
        <label htmlFor="support-topic">Topic</label>
        <select
          id="support-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="ds-support__input"
        >
          {TOPIC_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="ds-support__row">
        <div className="ds-support__field">
          <label htmlFor="support-name">Name (optional)</label>
          <input
            id="support-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={120}
            className="ds-support__input"
          />
        </div>

        <div className="ds-support__field">
          <label htmlFor="support-email">Email for reply (optional)</label>
          <input
            id="support-email"
            type="email"
            value={replyEmail}
            onChange={(e) => setReplyEmail(e.target.value)}
            placeholder="you@example.com"
            maxLength={200}
            className="ds-support__input"
          />
        </div>
      </div>

      <div className="ds-support__field">
        <label htmlFor="support-message">Message</label>
        <textarea
          id="support-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask a question, share feedback, or suggest a name or source..."
          maxLength={2500}
          className="ds-support__input ds-support__textarea"
        />
      </div>

      {status === 'error' && errorText ? (
        <p className="ds-support__error" role="alert">
          {errorText}
        </p>
      ) : null}

      <div className="ds-support__submit-row">
        <button type="submit" disabled={status === 'submitting'} className="ds-support__submit-btn">
          <FontAwesomeIcon icon={faPaperPlane} aria-hidden="true" />
          <span>{status === 'submitting' ? 'Sending...' : 'Send message'}</span>
        </button>
      </div>
    </form>
  );
}
