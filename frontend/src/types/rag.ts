export interface DocumentSummary {
  id: string;
  filename: string;
  file_size_bytes: number;
  char_count: number;
  chunk_count: number;
  uploaded_at: string;
  is_default: boolean;
}

export interface SourceChunk {
  document_id: string;
  document_name: string;
  chunk_index: number;
  content: string;
  similarity: number;
}

export interface ChatResponse {
  answer: string;
  sources: SourceChunk[];
  latency_ms: number;
  searched_documents: number;
  total_chunks_searched: number;
}

export interface HealthStatus {
  status: string;
  documents_indexed: number;
  total_chunks: number;
  embedding_model: string;
  gemini_configured: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: SourceChunk[];
  latency_ms?: number;
  searched_documents?: number;
  total_chunks_searched?: number;
  isError?: boolean;
}
