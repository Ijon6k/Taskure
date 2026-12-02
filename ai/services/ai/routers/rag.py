from typing import Literal

import structlog
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..config import settings
from ..providers.base import ProviderConfig, validate_endpoint_url
from ..providers.openai import OpenAIProvider
from ..services.api_client import GoAPIClient
from ..services.chunker import chunk_text, hash_chunk

router = APIRouter()
logger = structlog.get_logger(__name__)


class RAGRequest(BaseModel):
    query: str = Field(..., max_length=4000)
    project_id: str
    top_k: int = Field(default=5, ge=1, le=20)
    similarity_threshold: float = Field(default=0.7, ge=0.0, le=1.0)
    api_key: str | None = None
    endpoint: str | None = None


class RAGContextRequest(BaseModel):
    content: str
    project_id: str
    context_type: Literal["document", "project", "label", "time_block", "routine"] = "document"
    chunk_size: int = Field(default=1024, ge=256, le=4096)
    chunk_overlap: int = Field(default=128, ge=0, le=1024)
    api_key: str | None = None
    endpoint: str | None = None


class SearchResult(BaseModel):
    id: str
    content: str
    context_type: str
    chunk_index: int
    similarity: float


def _build_provider(api_key: str | None, endpoint: str | None) -> OpenAIProvider:
    key = api_key or settings.openai_api_key
    if not key:
        raise HTTPException(400, "OpenAI API key required for embeddings")

    ep = endpoint or settings.openai_endpoint or None
    if ep:
        try:
            validate_endpoint_url(ep)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    config = ProviderConfig(
        api_key=key,
        endpoint=ep,
        provider="openai",
    )
    return OpenAIProvider(config)


@router.post("/context")
async def upsert_context(req: RAGContextRequest):
    """Chunk + embed in the AI service, then persist via the Go backend."""
    provider = _build_provider(req.api_key, req.endpoint)
    api = GoAPIClient()
    try:
        chunks = chunk_text(
            req.content,
            chunk_size=req.chunk_size,
            overlap=req.chunk_overlap,
        )
        texts = [c.content for c in chunks]
        emb_vectors = await provider.embed_batch(texts) if texts else []
        payload_chunks = [
            {
                "content": chunk.content,
                "embedding": emb,
                "metadata": {
                    "hash": hash_chunk(chunk.content),
                    "chunk_index": chunk.index,
                    "total_chunks": chunk.total,
                },
            }
            for chunk, emb in zip(chunks, emb_vectors)
        ]

        result = await api.index_chunks(
            source_type=req.context_type,
            source_id="rag-context",
            chunks=payload_chunks,
            project_id=req.project_id,
        )
        return {"chunk_count": len(chunks), **result}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("rag_upsert_failed", project_id=req.project_id, error=str(exc))
        raise HTTPException(500, "Indexing failed") from exc
    finally:
        await provider.close()
        await api.close()


@router.post("/search")
async def search_context(req: RAGRequest):
    """Embed the query, then delegate hybrid vector+FTS search to the Go backend."""
    provider = _build_provider(req.api_key, req.endpoint)
    api = GoAPIClient()
    try:
        query_embedding = await provider.embed(req.query)
        payload = await api.rag_search(
            query_embedding=query_embedding,
            project_id=req.project_id,
            query=req.query,
            top_k=req.top_k,
            similarity_threshold=req.similarity_threshold,
        )
        return {
            "results": [
                SearchResult(
                    id=r.get("id", ""),
                    content=r.get("content", ""),
                    context_type=r.get("context_type", ""),
                    chunk_index=r.get("chunk_index", 0),
                    similarity=float(r.get("similarity", 0.0)),
                )
                for r in payload.get("results", [])
            ],
            "total": payload.get("total", 0),
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("rag_search_failed", project_id=req.project_id, error=str(exc))
        raise HTTPException(500, "Search failed") from exc
    finally:
        await provider.close()
        await api.close()
