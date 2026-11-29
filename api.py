import os
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import nltk
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import chunking
import embedding
import extract_text_document
import llm
import search_embeddings

# Ensure NLTK sentence tokenizer data is available
for resource in ("punkt", "punkt_tab"):
    try:
        nltk.data.find(f"tokenizers/{resource}")
    except LookupError:
        nltk.download(resource, quiet=True)

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_PDF_PATH = Path(
    os.getenv(
        "DEFAULT_DOCUMENT_PATH",
        "./Rakesh_Barthipaka_Resume_AIAgenticDeveloper_NTTDATA.pdf",
    )
)

app = FastAPI(
    title="Enterprise Document RAG API",
    version="1.0.0",
    description="FastAPI backend for enterprise document ingestion, semantic retrieval, and Gemini RAG chat.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory document store keyed by doc_id
DOCUMENTS: dict[str, dict] = {}


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=4000)
    document_ids: Optional[list[str]] = None
    top_k: int = Field(default=4, ge=1, le=12)


class SourceChunk(BaseModel):
    document_id: str
    document_name: str
    chunk_index: int
    content: str
    similarity: float


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceChunk]
    latency_ms: int
    searched_documents: int
    total_chunks_searched: int


class DocumentSummary(BaseModel):
    id: str
    filename: str
    file_size_bytes: int
    char_count: int
    chunk_count: int
    uploaded_at: str
    is_default: bool = False


def _extract_text_from_file(file_path: Path) -> str:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return extract_text_document.read_pdf(str(file_path))
    if suffix == ".docx":
        from docx import Document as DocxDocument

        docx_doc = DocxDocument(str(file_path))
        paragraphs = [p.text for p in docx_doc.paragraphs if p.text and p.text.strip()]
        return "\n".join(paragraphs)
    if suffix in {".txt", ".md", ".csv", ".json", ".log"}:
        return file_path.read_text(encoding="utf-8", errors="replace")
    raise ValueError(
        f"Unsupported file type: {suffix}. Supported types: .pdf, .docx, .txt, .md, .csv, .json, .log"
    )


def _ingest_document(file_path: Path, original_filename: str, is_default: bool = False) -> dict:
    text = _extract_text_from_file(file_path)
    if not text or not text.strip():
        raise ValueError("No readable text could be extracted from the document.")

    chunks = chunking.create_chunks(text, sentences_per_chunk=4)
    if not chunks:
        raise ValueError("Document produced zero text chunks.")

    embedding_records = embedding.create_embeddings(chunks)
    raw_embeddings = [record["embedding"] for record in embedding_records]

    doc_id = str(uuid.uuid4())
    doc_record = {
        "id": doc_id,
        "filename": original_filename,
        "file_size_bytes": file_path.stat().st_size,
        "char_count": len(text),
        "chunk_count": len(chunks),
        "chunks": chunks,
        "embeddings": raw_embeddings,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "is_default": is_default,
        "storage_path": str(file_path),
    }
    DOCUMENTS[doc_id] = doc_record
    return doc_record


@app.on_event("startup")
def load_default_document() -> None:
    if DEFAULT_PDF_PATH.exists():
        try:
            _ingest_document(DEFAULT_PDF_PATH, DEFAULT_PDF_PATH.name, is_default=True)
            print(f"[STARTUP] Indexed default document: {DEFAULT_PDF_PATH.name}")
        except Exception as exc:
            print(f"[STARTUP] Failed to index default document: {exc}")


@app.get("/api/health")
def health_check() -> dict:
    total_chunks = sum(doc["chunk_count"] for doc in DOCUMENTS.values())
    return {
        "status": "ok",
        "documents_indexed": len(DOCUMENTS),
        "total_chunks": total_chunks,
        "embedding_model": "all-MiniLM-L6-v2",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
    }


@app.get("/api/documents", response_model=list[DocumentSummary])
def list_documents() -> list[DocumentSummary]:
    return [
        DocumentSummary(
            id=doc["id"],
            filename=doc["filename"],
            file_size_bytes=doc["file_size_bytes"],
            char_count=doc["char_count"],
            chunk_count=doc["chunk_count"],
            uploaded_at=doc["uploaded_at"],
            is_default=doc["is_default"],
        )
        for doc in DOCUMENTS.values()
    ]


@app.post("/api/documents/upload", response_model=DocumentSummary)
async def upload_document(file: UploadFile = File(...)) -> DocumentSummary:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".pdf", ".docx", ".txt", ".md", ".csv", ".json", ".log"}:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{suffix}'. Please upload PDF, DOCX, TXT, MD, CSV, JSON, or LOG files.",
        )

    safe_name = f"{uuid.uuid4().hex}_{Path(file.filename).name}"
    dest_path = UPLOAD_DIR / safe_name

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    dest_path.write_bytes(content)

    try:
        doc = _ingest_document(dest_path, Path(file.filename).name, is_default=False)
    except ValueError as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Failed to process document: {exc}") from exc

    return DocumentSummary(
        id=doc["id"],
        filename=doc["filename"],
        file_size_bytes=doc["file_size_bytes"],
        char_count=doc["char_count"],
        chunk_count=doc["chunk_count"],
        uploaded_at=doc["uploaded_at"],
        is_default=doc["is_default"],
    )


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str) -> dict:
    doc = DOCUMENTS.pop(doc_id, None)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    if not doc.get("is_default"):
        Path(doc["storage_path"]).unlink(missing_ok=True)

    return {"deleted": True, "id": doc_id}


@app.post("/api/chat", response_model=ChatResponse)
def chat_with_documents(payload: ChatRequest) -> ChatResponse:
    query = payload.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    if not DOCUMENTS:
        raise HTTPException(
            status_code=400,
            detail="No documents are indexed. Please upload at least one document first.",
        )

    if payload.document_ids:
        target_docs = [DOCUMENTS[d_id] for d_id in payload.document_ids if d_id in DOCUMENTS]
        if not target_docs:
            raise HTTPException(status_code=404, detail="None of the selected documents were found.")
    else:
        target_docs = list(DOCUMENTS.values())

    start_time = time.perf_counter()

    # Build combined chunk pool while preserving document metadata
    combined_chunks: list[str] = []
    combined_embeddings: list[list[float]] = []
    chunk_metadata: list[tuple[str, str, int]] = []

    for doc in target_docs:
        for idx, (chunk_text, emb) in enumerate(zip(doc["chunks"], doc["embeddings"])):
            combined_chunks.append(chunk_text)
            combined_embeddings.append(emb)
            chunk_metadata.append((doc["id"], doc["filename"], idx))

    if not combined_chunks:
        raise HTTPException(status_code=400, detail="Selected documents contain no chunks.")

    # Retrieve top-k chunks across selected documents
    # Use search_embeddings by matching chunk text/index via a temporary lookup
    similar_chunks = search_embeddings.get_top_k_similar_chunks(
        chunks=combined_chunks,
        embeddings=combined_embeddings,
        user_query=query,
        top_k=payload.top_k,
    )

    # Map retrieved chunks back to their document metadata
    chunk_to_meta: dict[str, list[tuple[str, str, int]]] = {}
    for text, meta in zip(combined_chunks, chunk_metadata):
        chunk_to_meta.setdefault(text, []).append(meta)

    sources: list[SourceChunk] = []
    used_counts: dict[str, int] = {}
    for item in similar_chunks:
        text = item["chunk"]
        occ = used_counts.get(text, 0)
        used_counts[text] = occ + 1
        meta_list = chunk_to_meta.get(text, [("unknown", "Unknown Document", 0)])
        doc_id, doc_name, chunk_idx = meta_list[min(occ, len(meta_list) - 1)]
        sources.append(
            SourceChunk(
                document_id=doc_id,
                document_name=doc_name,
                chunk_index=chunk_idx,
                content=text,
                similarity=round(float(item["similarity"]), 4),
            )
        )

    try:
        answer = llm.generate_response(
            user_query=query,
            retrieved_chunks=similar_chunks,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM generation failed: {exc}") from exc

    latency_ms = int((time.perf_counter() - start_time) * 1000)

    return ChatResponse(
        answer=answer,
        sources=sources,
        latency_ms=latency_ms,
        searched_documents=len(target_docs),
        total_chunks_searched=len(combined_chunks),
    )
