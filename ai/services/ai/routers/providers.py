from typing import Literal

import structlog
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..providers import build_provider, resolve_provider_config

router = APIRouter()
logger = structlog.get_logger(__name__)


class ProviderTestRequest(BaseModel):
    provider: Literal["openai", "anthropic"]
    api_key: str | None = None
    endpoint: str | None = None
    model: str | None = None


@router.post("/test")
async def test_provider(req: ProviderTestRequest):
    """Validate a provider connection using the provider SDK."""
    try:
        config = resolve_provider_config(
            api_key=req.api_key,
            endpoint=req.endpoint,
            model=req.model,
            provider=req.provider,
        )
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

    provider = build_provider(config)
    try:
        await provider.test_connection()
    except Exception as exc:
        logger.warning("provider_test_failed", provider=req.provider, error=str(exc))
        msg = str(exc).lower()
        if "401" in msg or "unauthorized" in msg or "invalid api key" in msg or "authentication" in msg:
            raise HTTPException(401, "Invalid API key. Please check your credentials and try again.") from exc
        if "404" in msg or "not found" in msg:
            raise HTTPException(404, "Model or endpoint not found. Please verify the endpoint URL and model name.") from exc
        if "timeout" in msg or "timed out" in msg:
            raise HTTPException(504, "Connection timed out. The AI provider took too long to respond.") from exc
        if "connect" in msg or "connection" in msg or "refused" in msg or "unreachable" in msg:
            raise HTTPException(400, "Could not reach the AI provider. Please check the endpoint URL and make sure the service is running.") from exc
        raise HTTPException(400, f"Connection test failed: {exc}") from exc
    finally:
        await provider.close()

    return {"ok": True, "provider": req.provider, "model": config.model}
