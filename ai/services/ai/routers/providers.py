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
        raise HTTPException(400, "Connection test failed") from exc
    finally:
        await provider.close()

    return {"ok": True, "provider": req.provider, "model": config.model}
