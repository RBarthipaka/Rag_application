import numpy as np
from sentence_transformers import SentenceTransformer


# Load the same model used for document embeddings
model = SentenceTransformer("all-MiniLM-L6-v2")


def get_top_k_similar_chunks(
    chunks: list[str],
    embeddings: list[list[float]],
    user_query: str,
    top_k: int = 3
) -> list[dict]:
    """
    Find the top-k most similar chunks for a user query
    using cosine similarity.
    """

    if not chunks:
        return []

    if not embeddings:
        return []

    if len(chunks) != len(embeddings):
        raise ValueError(
            "Number of chunks must match number of embeddings."
        )

    if not user_query.strip():
        raise ValueError("User query cannot be empty.")

    # Create embedding for user query
    query_embedding = model.encode(
        user_query,
        convert_to_numpy=True
    )

    # Convert document embeddings to numpy array
    document_embeddings = np.array(embeddings)

    # Normalize vectors
    query_embedding = query_embedding / np.linalg.norm(query_embedding)

    document_embeddings = (
        document_embeddings /
        np.linalg.norm(
            document_embeddings,
            axis=1,
            keepdims=True
        )
    )

    # Cosine similarity
    similarities = np.dot(
        document_embeddings,
        query_embedding
    )

    # Get top-k indexes
    top_k = min(top_k, len(chunks))

    top_indexes = np.argsort(
        similarities
    )[::-1][:top_k]

    results = []

    for index in top_indexes:
        results.append({
            "chunk": chunks[index],
            "similarity": float(similarities[index])
        })

    return results