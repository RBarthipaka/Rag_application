from sentence_transformers import SentenceTransformer


# Load the embedding model once
model = SentenceTransformer("all-MiniLM-L6-v2")


def create_embeddings(chunks: list[str]) -> list[dict]:
    """
    Create embeddings for document chunks using
    Sentence Transformers.
    """

    if not chunks:
        return []

    # Generate embeddings for all chunks
    embeddings = model.encode(
        chunks,
        convert_to_numpy=True
    )

    result = []

    for index, (chunk, embedding) in enumerate(
        zip(chunks, embeddings)
    ):
        result.append({
            "chunk_id": index,
            "text": chunk,
            "embedding": embedding.tolist()
        })

    return result

