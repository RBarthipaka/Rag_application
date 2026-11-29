import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Database,
  FileText,
  Loader2,
  ShieldCheck,
  Square,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { DocumentSummary, HealthStatus } from '../types/rag';

interface SidebarProps {
  documents: DocumentSummary[];
  selectedDocIds: string[];
  health: HealthStatus | null;
  isUploading: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onUploadFile: (file: File) => Promise<void>;
  onToggleSelectDoc: (docId: string) => void;
  onFocusDoc: (docId: string) => void;
  onSelectAllDocs: () => void;
  onDeleteDoc: (docId: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  documents,
  selectedDocIds,
  health,
  isUploading,
  isOpenMobile,
  onCloseMobile,
  onUploadFile,
  onToggleSelectDoc,
  onFocusDoc,
  onSelectAllDocs,
  onDeleteDoc,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      await onUploadFile(file);
    }
  };

  const allSelected = documents.length > 0 && selectedDocIds.length === documents.length;

  return (
    <aside className={`sidebar ${isOpenMobile ? 'open' : ''}`}>
      <div className="sidebar-header">
        <div className="brand">
          <div className="brand-icon">
            <Database size={18} />
          </div>
          <div>
            <div className="brand-title">DocuMind RAG</div>
            <div className="brand-subtitle">Enterprise Knowledge Base</div>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          style={{ display: isOpenMobile ? 'inline-flex' : 'none' }}
        >
          <X size={15} />
        </button>
      </div>

      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md,.csv,.json,.log"
          multiple
          hidden
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        {isUploading ? (
          <Loader2 size={22} className="spin" style={{ color: 'var(--accent)' }} />
        ) : (
          <UploadCloud size={22} style={{ color: 'var(--accent)' }} />
        )}
        <div className="upload-zone-title">
          {isUploading ? 'Indexing document...' : 'Upload Any Document'}
        </div>
        <div className="upload-zone-sub">PDF, DOCX, TXT, MD, CSV, JSON (drag &amp; drop)</div>
      </div>

      <div className="sidebar-section-header">
        <span>Indexed Documents ({documents.length})</span>
        {documents.length > 0 && (
          <button
            className="icon-btn"
            style={{ padding: '2px 7px', fontSize: '11px' }}
            onClick={onSelectAllDocs}
          >
            {allSelected ? 'Clear filter' : 'Select all'}
          </button>
        )}
      </div>

      <div className="doc-list">
        {documents.length === 0 ? (
          <div style={{ padding: '20px 10px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            No documents indexed yet. Upload a PDF or text file to begin.
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = selectedDocIds.includes(doc.id);
            return (
              <div key={doc.id} className={`doc-card ${isSelected ? 'selected' : ''}`}>
                <button
                  onClick={() => onToggleSelectDoc(doc.id)}
                  aria-label={`Select ${doc.filename}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    marginTop: 2,
                    cursor: 'pointer',
                    color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                </button>
                <div className="doc-card-body">
                  <div className="doc-name" title={doc.filename}>
                    <FileText size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                    {doc.filename}
                  </div>
                  <div className="doc-meta">
                    <span>{doc.chunk_count} chunks</span>
                    <span>•</span>
                    <span>{formatBytes(doc.file_size_bytes)}</span>
                    {doc.is_default && <span className="badge badge-accent">Default</span>}
                  </div>
                </div>
                <button
                  className="icon-btn"
                  style={{ padding: '3px 7px', fontSize: '11px' }}
                  onClick={() => onFocusDoc(doc.id)}
                  title="Ask questions only on this document"
                >
                  Focus
                </button>
                <button
                  className="icon-btn"
                  style={{ padding: '4px 6px', borderColor: 'transparent' }}
                  onClick={() => void onDeleteDoc(doc.id)}
                  title="Remove document"
                  aria-label={`Delete ${doc.filename}`}
                >
                  <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            <ShieldCheck size={14} style={{ color: health?.status === 'ok' ? 'var(--success)' : 'var(--warning)' }} />
            {health?.status === 'ok' ? 'RAG Engine Online' : 'Connecting...'}
          </span>
          <span className={`badge ${health?.gemini_configured ? 'badge-success' : 'badge-warning'}`}>
            {health?.gemini_configured ? 'Gemini Ready' : 'API Key Missing'}
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          Model: {health?.embedding_model || 'all-MiniLM-L6-v2'} • {health?.total_chunks ?? 0} total chunks
        </div>
      </div>
    </aside>
  );
};
