"""
Lightweight RAG layer. At this schema size (two tables) a static prompt
is enough for accuracy, so app/services/nl_to_sql.py doesn't call this by
default. This module exists so the same pattern extends cleanly once you
add more tables (trajectories, deployments, region gazetteer, etc.) or
want to retrieve similar past question->SQL pairs as few-shot examples.

Usage:
    store = SchemaVectorStore()
    store.add_examples(FEW_SHOT_EXAMPLES)          # one-time seeding
    similar = store.retrieve("floats near equator", k=3)
"""
import chromadb
from chromadb.utils import embedding_functions

from app.config import settings

_embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
    model_name="all-MiniLM-L6-v2"
)


class SchemaVectorStore:
    def __init__(self):
        self.client = chromadb.PersistentClient(path=settings.chroma_persist_dir)
        self.collection = self.client.get_or_create_collection(
            name="floatchat_examples", embedding_function=_embed_fn
        )

    def add_examples(self, examples: list[dict]) -> None:
        self.collection.upsert(
            ids=[f"ex-{i}" for i in range(len(examples))],
            documents=[e["question"] for e in examples],
            metadatas=[{"sql": e["sql"]} for e in examples],
        )

    def retrieve(self, question: str, k: int = 3) -> list[dict]:
        result = self.collection.query(query_texts=[question], n_results=k)
        out = []
        for doc, meta in zip(result["documents"][0], result["metadatas"][0]):
            out.append({"question": doc, "sql": meta["sql"]})
        return out