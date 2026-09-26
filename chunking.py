import nltk
from nltk.tokenize import sent_tokenize


def create_chunks(text: str, sentences_per_chunk: int = 5) -> list[str]:
    """
    Split document text into sentences and group them
    into chunks.

    Args:
        text: Extracted PDF text.
        sentences_per_chunk: Number of sentences per chunk.

    Returns:
        List of text chunks.
    """

    if not text or not text.strip():
        return []

    # Convert text into sentences
    sentences = sent_tokenize(text)

    chunks = []

    for i in range(0, len(sentences), sentences_per_chunk):
        chunk = " ".join(
            sentences[i:i + sentences_per_chunk]
        )

        chunks.append(chunk)

    return chunks