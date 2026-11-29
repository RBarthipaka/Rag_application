import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Download,
  FileSearch,
  Loader2,
  Menu,
  Moon,
  Send,
  Sparkles,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import type { ChatMessage, DocumentSummary, SourceChunk } from '../types/rag';

interface ChatAreaProps {
  messages: ChatMessage[];
  documents: DocumentSummary[];
  selectedDocIds: string[];
  topK: number;
  theme: 'light' | 'dark';
  isSending: boolean;
  onChangeTopK: (k: number) => void;
  onToggleTheme: () => void;
  onOpenMobileSidebar: () => void;
  onSendMessage: (query: string) => Promise<void>;
  onClearChat: () => void;
  onResetScope: () => void;
  onInspectSources: (sources: SourceChunk[], highlightIndex?: number) => void;
}

function buildStarterPrompts(activeDocs: DocumentSummary[]): string[] {
  if (activeDocs.length === 0) {
    return [
      'Summarize the key points and main topics across the uploaded documents.',
      'What are the most important facts, figures, or dates mentioned?',
      'List all action items, recommendations, or conclusions.',
      'Explain the core concepts covered in the knowledge base.',
    ];
  }
  if (activeDocs.length === 1) {
    const name = activeDocs[0].filename;
    return [
      `Summarize the key takeaways and main sections of ${name}.`,
      `What are the most important technical details or facts in ${name}?`,
      `Extract all key entities, roles, dates, or metrics from ${name}.`,
      `What questions can this document answer in detail?`,
    ];
  }
  return [
    `Compare and summarize the main topics across all ${activeDocs.length} documents.`,
    'What common themes or key findings appear across the indexed documents?',
    'Extract all key metrics, technical details, and named entities.',
    'List the most important takeaways from each uploaded document.',
  ];
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  messages,
  documents,
  selectedDocIds,
  topK,
  theme,
  isSending,
  onChangeTopK,
  onToggleTheme,
  onOpenMobileSidebar,
  onSendMessage,
  onClearChat,
  onResetScope,
  onInspectSources,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExport = () => {
    if (messages.length === 0) return;
    const content = messages
      .map((m) => `[${m.role.toUpperCase()}] (${m.timestamp})\n${m.content}\n`)
      .join('\n---\n\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `documind-rag-transcript-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeDocs =
    selectedDocIds.length > 0
      ? documents.filter((d) => selectedDocIds.includes(d.id))
      : documents;

  const starterPrompts = buildStarterPrompts(activeDocs);

  const scopeLabel =
    selectedDocIds.length > 0
      ? `Searching ${selectedDocIds.length} selected doc${selectedDocIds.length === 1 ? '' : 's'}`
      : `Searching all ${documents.length} doc${documents.length === 1 ? '' : 's'}`;

  return (
    <main className="main-panel">
      <header className="topbar">
        <div className="topbar-left">
          <button
            className="icon-btn"
            onClick={onOpenMobileSidebar}
            aria-label="Open document sidebar"
          >
            <Menu size={16} />
          </button>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Document Intelligence Chat</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{scopeLabel}</div>
          </div>
        </div>

        <div className="topbar-right">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            Top-K
            <select
              className="select-control"
              value={topK}
              onChange={(e) => onChangeTopK(Number(e.target.value))}
              aria-label="Top-K chunks"
            >
              {[2, 3, 4, 5, 6, 8].map((val) => (
                <option key={val} value={val}>
                  {val} chunks
                </option>
              ))}
            </select>
          </label>

          <button
            className="icon-btn"
            onClick={handleExport}
            disabled={messages.length === 0}
            title="Export conversation as Markdown"
          >
            <Download size={14} />
            Export
          </button>

          <button
            className="icon-btn"
            onClick={onClearChat}
            disabled={messages.length === 0}
            title="Clear conversation"
          >
            <Trash2 size={14} />
            Clear
          </button>

          <button
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      <div className="chat-scroll">
        <div className="chat-container">
          {messages.length === 0 ? (
            <div className="empty-state">
              <div
                style={{
                  width: 48,
                  height: 48,
                  margin: '0 auto',
                  borderRadius: 12,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Sparkles size={24} />
              </div>
              <h2>Enterprise Document RAG Assistant</h2>
              <p>
                Ask grounded questions across your indexed documents. Every response is strictly
                anchored to retrieved semantic chunks with verifiable similarity scores.
              </p>
              <div className="prompt-grid">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    className="prompt-chip"
                    onClick={() => void onSendMessage(prompt)}
                    disabled={documents.length === 0 || isSending}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`message-row ${msg.role}`}>
                <div className={`avatar ${msg.role}`}>
                  {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={`message-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}>
                  <div className="message-text">{msg.content}</div>

                  {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                    <div className="source-pills">
                      {msg.sources.map((src, idx) => (
                        <button
                          key={`${msg.id}-src-${idx}`}
                          className="source-pill"
                          onClick={() => onInspectSources(msg.sources || [], idx)}
                          title="Inspect retrieved chunk"
                        >
                          <FileSearch size={12} />
                          {src.document_name} • {(src.similarity * 100).toFixed(0)}%
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.role === 'assistant' && !msg.isError && (
                    <div className="message-meta">
                      <span>
                        {msg.latency_ms ? `${msg.latency_ms} ms` : ''}
                        {msg.searched_documents
                          ? ` • ${msg.searched_documents} doc(s), ${msg.total_chunks_searched} chunks`
                          : ''}
                      </span>
                      <button
                        className="icon-btn"
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        onClick={() => void handleCopy(msg.id, msg.content)}
                      >
                        {copiedId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === msg.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isSending && (
            <div className="message-row assistant">
              <div className="avatar assistant">
                <Bot size={16} />
              </div>
              <div className="message-bubble assistant" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <Loader2 size={16} className="spin" style={{ color: 'var(--accent)' }} />
                <span>Retrieving relevant chunks and generating grounded response...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="composer-wrapper">
        {documents.length > 0 && (
          <div
            style={{
              maxWidth: 860,
              margin: '0 auto 8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 11,
              color: 'var(--text-muted)',
              gap: 8,
            }}
          >
            <span>
              Active scope:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {selectedDocIds.length === 0
                  ? `All ${documents.length} indexed document(s)`
                  : activeDocs.map((d) => d.filename).join(', ')}
              </strong>
            </span>
            {selectedDocIds.length > 0 && (
              <button
                className="icon-btn"
                style={{ padding: '2px 8px', fontSize: 11 }}
                onClick={onResetScope}
              >
                Search all docs
              </button>
            )}
          </div>
        )}
        <form className="composer-box" onSubmit={(e) => void handleSubmit(e)}>
          <textarea
            className="composer-input"
            rows={1}
            placeholder={
              documents.length === 0
                ? 'Upload a document in the sidebar to start asking questions...'
                : 'Ask a question about your documents... (Enter to send, Shift+Enter for new line)'
            }
            value={input}
            disabled={documents.length === 0 || isSending}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
          />
          <button
            type="submit"
            className="send-btn"
            disabled={!input.trim() || documents.length === 0 || isSending}
          >
            <Send size={15} />
            Send
          </button>
        </form>
      </div>
    </main>
  );
};
