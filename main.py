import extract_text_document
import chunking
import embedding
import search_embeddings
import llm


if __name__ == "__main__":
    print("======RAG AI Application Started======")

    # Step 1: Extract text from PDF
    text = extract_text_document.read_pdf(
        r"C:\Users\rakesh.barthipaka\Project\Rag_application\Rakesh_Barthipaka_Resume_AIAgenticDeveloper_NTTDATA.pdf"
    )
    print(f"[INFO] Extracted {len(text)} characters from PDF.")

    # Step 2: Create chunks
    chunks = chunking.create_chunks(text, sentences_per_chunk=3)
    print(f"[INFO] Created {len(chunks)} chunks.")

    # Step 3: Create embeddings for all chunks
    print("[INFO] Generating embeddings...")
    embedding_records = embedding.create_embeddings(chunks)

    # Extract raw embedding vectors (list of floats) for similarity search
    raw_embeddings = [record["embedding"] for record in embedding_records]
    print(f"[INFO] Generated {len(raw_embeddings)} embeddings.")

    # Step 4: Accept user query from command line
    print("\n" + "=" * 40)
    user_query = input("Enter your question: ").strip()

    if not user_query:
        print("[ERROR] Query cannot be empty. Exiting.")
        exit(1)

    # Step 5: Search for top-k similar chunks
    print("\n[INFO] Searching for relevant chunks...")
    similar_chunks = search_embeddings.get_top_k_similar_chunks(
        chunks=chunks,
        embeddings=raw_embeddings,
        user_query=user_query,
        top_k=3
    )

    print(f"[INFO] Found {len(similar_chunks)} relevant chunk(s):")
    for i, result in enumerate(similar_chunks, start=1):
        preview = result["chunk"][:80]
        score = result["similarity"]
        print(f"  [{i}] Similarity: {score:.4f} | {preview}...")

    # Step 6: Generate answer using Gemini LLM
    print("\n[INFO] Generating answer with LLM...")
    answer = llm.generate_response(
        user_query=user_query,
        retrieved_chunks=similar_chunks
    )

    # Step 7: Display final answer
    print("\n====== ANSWER ======\n")
    print(answer)
    print("\n======RAG AI Application Ended======")
