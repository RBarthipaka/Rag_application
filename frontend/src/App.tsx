import React, { useCallback, useEffect, useState } from 'react';
import { ChatArea } from './components/ChatArea';
import { EvidenceDrawer } from './components/EvidenceDrawer';
import { Sidebar } from './components/Sidebar';
import {
  deleteDocument,
  fetchDocuments,
  fetchHealth,
  sendChatQuery,
  uploadDocument,
} from './services/api';
import type { ChatMessage, DocumentSummary, HealthStatus, SourceChunk } from './types/rag';

export const App: React.FC = () => {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [topK, setTopK] = useState<number>(4);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeSources, setActiveSources] = useState<SourceChunk[] | null>(null);
  const [highlightedSourceIndex, setHighlightedSourceIndex] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const refreshData = useCallback(async () => {
    try {
      const [docsRes, healthRes] = await Promise.all([fetchDocuments(), fetchHealth()]);
      setDocuments(docsRes);
      setHealth(healthRes);
      setBannerError(null);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to reach RAG backend.');
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    setBannerError(null);
    try {
      const uploaded = await uploadDocument(file);
      await refreshData();
      setMessages((prev) => [
        ...prev,
        {
          id: `upload-${Date.now()}`,
          role: 'assistant',
          content: `Indexed "${uploaded.filename}" (${uploaded.chunk_count} chunks). You can now ask questions about it or across all indexed documents.`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setBannerError(null);
    try {
      await deleteDocument(docId);
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      await refreshData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleToggleSelectDoc = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleFocusDoc = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.length === 1 && prev[0] === docId ? [] : [docId]
    );
  };

  const handleResetScope = () => {
    setSelectedDocIds([]);
  };

  const handleSelectAllDocs = () => {
    if (selectedDocIds.length === documents.length) {
      setSelectedDocIds([]);
    } else {
      setSelectedDocIds(documents.map((d) => d.id));
    }
  };

  const handleSendMessage = async (query: string) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);
    setBannerError(null);

    try {
      const res = await sendChatQuery(query, selectedDocIds, topK);
      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        timestamp: new Date().toLocaleTimeString(),
        sources: res.sources,
        latency_ms: res.latency_ms,
        searched_documents: res.searched_documents,
        total_chunks_searched: res.total_chunks_searched,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (res.sources.length > 0) {
        setActiveSources(res.sources);
        setHighlightedSourceIndex(0);
      }
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: err instanceof Error ? err.message : 'Failed to generate answer.',
        timestamp: new Date().toLocaleTimeString(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {bannerError && (
        <div
          style={{
            background: 'var(--danger-soft)',
            color: 'var(--danger)',
            borderBottom: '1px solid var(--danger)',
            padding: '7px 16px',
            fontSize: 12,
            fontWeight: 600,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{bannerError}</span>
          <button
            onClick={() => setBannerError(null)}
            style={{
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className={`app-shell ${activeSources ? 'with-evidence' : ''}`} style={{ flex: 1 }}>
        <Sidebar
          documents={documents}
          selectedDocIds={selectedDocIds}
          health={health}
          isUploading={isUploading}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onUploadFile={handleUploadFile}
          onToggleSelectDoc={handleToggleSelectDoc}
          onFocusDoc={handleFocusDoc}
          onSelectAllDocs={handleSelectAllDocs}
          onDeleteDoc={handleDeleteDoc}
        />

        <ChatArea
          messages={messages}
          documents={documents}
          selectedDocIds={selectedDocIds}
          topK={topK}
          theme={theme}
          isSending={isSending}
          onChangeTopK={setTopK}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onSendMessage={handleSendMessage}
          onClearChat={() => {
            setMessages([]);
            setActiveSources(null);
          }}
          onResetScope={handleResetScope}
          onInspectSources={(sources, idx) => {
            setActiveSources(sources);
            setHighlightedSourceIndex(idx ?? null);
          }}
        />

        {activeSources && (
          <EvidenceDrawer
            sources={activeSources}
            highlightedIndex={highlightedSourceIndex}
            onClose={() => {
              setActiveSources(null);
              setHighlightedSourceIndex(null);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default App;
