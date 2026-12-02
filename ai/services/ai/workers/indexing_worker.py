"""Indexing worker — processes outbox events to chunk, embed, and store document chunks via Go API."""

import structlog

from ..config import settings
from ..providers.base import ProviderConfig
from ..providers.openai import OpenAIProvider
from ..services.api_client import GoAPIClient
from ..services.chunker import chunk_text, hash_chunk
from ..services.parser import DocumentParseError, parse_bytes
from .outbox_poller import OutboxEvent, OutboxPoller

logger = structlog.get_logger(__name__)


async def _resolve_embedding_provider(api: GoAPIClient, project_id: str) -> OpenAIProvider | None:
    if settings.openai_api_key:
        return OpenAIProvider(ProviderConfig(
            api_key=settings.openai_api_key,
            endpoint=settings.openai_endpoint or None,
            provider="openai",
        ))
    if project_id:
        project_cfg = await api.get_internal_project_provider(project_id)
        if project_cfg and project_cfg.get("provider") == "openai" and project_cfg.get("api_key"):
            return OpenAIProvider(ProviderConfig(
                api_key=project_cfg["api_key"],
                endpoint=project_cfg.get("endpoint") or None,
                provider="openai",
            ))
    return None


async def _index_content(
    content: str,
    project_id: str,
    context_type: str,
    source_id: str,
    extra_meta: dict | None = None,
):
    api = GoAPIClient()
    provider: OpenAIProvider | None = None
    try:
        chunks = chunk_text(content, chunk_size=settings.rag_chunk_size, overlap=settings.rag_chunk_overlap)
        if not chunks:
            return

        provider = await _resolve_embedding_provider(api, project_id)
        emb_vectors: list[list[float] | None] = [None] * len(chunks)
        if provider is not None:
            try:
                texts = [c.content for c in chunks]
                emb_vectors = list(await provider.embed_batch(texts))
            except Exception as exc:
                logger.warning("indexing_embed_fallback_fts", project_id=project_id, source_id=source_id, error=str(exc))

        embeddings = []
        for chunk, emb in zip(chunks, emb_vectors):
            meta = {
                "hash": hash_chunk(chunk.content),
                "chunk_index": chunk.index,
                "total_chunks": chunk.total,
            }
            if extra_meta:
                meta.update(extra_meta)
            embeddings.append({
                "content": chunk.content,
                "embedding": emb,
                "metadata": meta,
            })

        await api.index_chunks(context_type, source_id, embeddings, project_id)
    finally:
        if provider is not None:
            await provider.close()
        await api.close()


async def _handle_resource_uploaded(event: OutboxEvent):
    project_id = event.payload.get("project_id", "")
    if not project_id:
        return

    content = event.payload.get("content", "")
    file_name = event.payload.get("file_name") or event.payload.get("title") or "document.txt"
    object_key = event.payload.get("object_key", "")
    context_type = event.payload.get("context_type", "document")

    if not content and object_key:
        api = GoAPIClient()
        try:
            raw = await api.download_storage_file(object_key)
            content = parse_bytes(file_name, raw)
        except DocumentParseError as exc:
            logger.info("resource_skip_parse", file_name=file_name, reason=str(exc))
            return
        finally:
            await api.close()

    if not content.strip():
        return

    await _index_content(
        content,
        project_id,
        context_type,
        event.aggregate_id,
        extra_meta={"title": file_name, "object_key": object_key} if object_key else {"title": file_name},
    )


async def _handle_notebook_section_changed(event: OutboxEvent):
    content = event.payload.get("content", "")
    project_id = event.payload.get("project_id", "")

    if not content or not project_id:
        return

    title = event.payload.get("page_title", "")
    await _index_content(
        content,
        project_id,
        "notebook",
        event.aggregate_id,
        extra_meta={"title": title} if title else None,
    )


async def _handle_source_deleted(event: OutboxEvent):
    project_id = event.payload.get("project_id", "")
    if not project_id or not event.aggregate_id:
        return
    api = GoAPIClient()
    try:
        await api.delete_index(event.aggregate_id, project_id)
    finally:
        await api.close()


async def _handle_task_created(event: OutboxEvent):
    title = event.payload.get("title", "")
    description = event.payload.get("description", "")
    project_id = event.payload.get("project_id", "")

    content = f"Task: {title}\n{description}".strip()
    if not content or not project_id:
        return

    await _index_content(content, project_id, "task", event.aggregate_id)


def register(poller: OutboxPoller):
    poller.on("resource.uploaded")(_handle_resource_uploaded)
    poller.on("resource.deleted")(_handle_source_deleted)
    poller.on("notebook.section_changed")(_handle_notebook_section_changed)
    poller.on("notebook.deleted")(_handle_source_deleted)
    poller.on("task.created")(_handle_task_created)
