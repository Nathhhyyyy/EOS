import React, { useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';

export interface SimpleChatEntry {
  id: string;
  senderName: string;
  text: string;
  isMine: boolean;
  tag?: string;
}

const QUICK_REACTIONS = ['Good luck!', 'Nice move!', 'Well played!', 'GG!'];

interface MatchChatPanelProps {
  messages: SimpleChatEntry[];
  disabled?: boolean;
  placeholder?: string;
  onSendMessage: (text: string) => void;
}

export const MatchChatPanel: React.FC<MatchChatPanelProps> = ({
  messages,
  disabled = false,
  placeholder = 'Send a message…',
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const submitText = (text: string) => {
    const clean = text.trim();
    if (!clean || disabled) return;
    onSendMessage(clean.slice(0, 200));
    setDraft('');
    window.setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight;
      }
    }, 30);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        ref={listRef}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
          maxHeight: '190px',
          minHeight: '90px',
          overflowY: 'auto',
          padding: '6px',
          borderRadius: '10px',
          background: 'var(--bg-elev)',
          border: '1px solid var(--border)',
        }}
      >
        {messages.length === 0 ? (
          <div style={{ margin: 'auto', fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MessageSquare size={13} /> Say hello or share a quick GG
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              style={{
                alignSelf: m.isMine ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                padding: '6px 9px',
                borderRadius: '10px',
                background: m.isMine ? 'var(--gold-soft)' : 'var(--bg-card)',
                border: '1px solid var(--border)',
                fontSize: '0.77rem',
                lineHeight: 1.35,
              }}
            >
              <div className="mono" style={{ fontSize: '0.64rem', color: 'var(--emerald-bright)', fontWeight: 700, marginBottom: '2px' }}>
                {m.senderName}{m.tag ? ` · ${m.tag}` : ''}
              </div>
              <div>{m.text}</div>
            </div>
          ))
        )}
      </div>

      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {QUICK_REACTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled}
            onClick={() => submitText(q)}
            className="eos-pill-btn"
            style={{ padding: '4px 8px', fontSize: '0.68rem', opacity: disabled ? 0.5 : 1 }}
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitText(draft);
        }}
        style={{ display: 'flex', gap: '6px' }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={disabled}
          maxLength={200}
          placeholder={placeholder}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '9px',
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-elev)',
            color: 'var(--text)',
            fontSize: '0.8rem',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          aria-label="Send message"
          style={{
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '9px',
            padding: '0 11px',
            display: 'grid',
            placeItems: 'center',
            opacity: disabled || !draft.trim() ? 0.45 : 1,
          }}
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};
