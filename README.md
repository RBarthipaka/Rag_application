# RAG Application

A simple Retrieval-Augmented Generation (RAG) application built with Python.

This project extracts text from PDF documents, splits the text into chunks, generates embeddings using Sentence Transformers, retrieves the most relevant chunks using cosine similarity, and generates a final response using Google Gemini.

## Architecture

```text
                    PDF Document
                         |
                         v
                  PDF Text Extraction
                         |
                         v
                  Sentence Tokenization
                         |
                         v
                     Chunking
                         |
                         v
              Sentence Transformer
                  Embeddings
                         |
                         v
                  Cosine Similarity
                         |
                  User Query
                         |
                         v
                    Top-K Chunks
                         |
                         v
                    Google Gemini
                         |
                         v
                    Final Answer