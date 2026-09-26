import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

# Models tried in order if a higher-priority one is unavailable
_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-2.5-flash"]


def generate_response(
    user_query: str,
    retrieved_chunks: list[dict]
) -> str:
    """
    Generate an answer using Gemini based only on
    the retrieved document chunks.
    """

    if not user_query.strip():
        raise ValueError("User query cannot be empty.")

    if not retrieved_chunks:
        return "I could not find relevant information in the document."

    # Combine retrieved chunks into context
    context = "\n\n".join(
        f"Context {index + 1}:\n{item['chunk']}"
        for index, item in enumerate(retrieved_chunks)
    )

    prompt = f"""
You are a helpful RAG assistant.

Answer the user's question using ONLY the information
provided in the document context below.

Rules:
1. Do not use outside knowledge.
2. Do not make up information.
3. If the answer is not present in the context, say:
   "I could not find this information in the document."
4. Give a clear and concise answer.
5. Do not mention the context or retrieval process unless necessary.

Document Context:
-------------------------
{context}
-------------------------

User Question:
{user_query}

Answer:
"""

    last_error = None
    for model_name in _MODELS:
        for attempt in range(1, 4):          # up to 3 retries per model
            try:
                print(f"[LLM] Trying {model_name} (attempt {attempt})...")
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt
                )
                return response.text
            except errors.ServerError as e:
                print(f"[LLM] {model_name} unavailable: {e}. Waiting {attempt * 5}s...")
                last_error = e
                time.sleep(attempt * 5)
            except Exception as e:
                print(f"[LLM] Unexpected error with {model_name}: {e}")
                last_error = e
                break   # don't retry on non-server errors

    raise RuntimeError(
        f"All models failed. Last error: {last_error}"
    )