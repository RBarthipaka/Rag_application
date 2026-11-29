import React from 'react';
import { BookOpen, FileText, X } from 'lucide-react';
import type { SourceChunk } from '../types/rag';

interface EvidenceDrawerProps {
  sources: SourceChunk[];
  highlightedIndex: number | null;
  onClose: () => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  sources,
  highlightedIndex,
  onClose,
}) => {
  return (
    <aside className="evidence-drawer">
      <div className="evidence-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BookOpen size={17} style={{ color: 'var(--accent)' }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Source Evidence</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {sources.length} retrieved chunk{sources.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close evidence drawer">
          <X size={15} />
        </button>
      </div>

      <div className="evidence-list">
        {sources.map((src, idx) => {
          const scorePct = (src.similarity * 100).toFixed(1);
          const isHighlighted = highlightedIndex === idx;
          return (
            <div
              key={`${src.document_id}-${src.chunk_index}-${idx}`}
              className={`evidence-card ${isHighlighted ? 'highlighted' : ''}`}
            >
              <div className="evidence-card-top">
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={src.document_name}
                >
                  <FileText size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  {src.document_name} (#{src.chunk_index + 1})
                </span>
                <span className="badge badge-success">{scorePct}% match</span>
              </div>
              <div className="evidence-text">{src.content}</div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
