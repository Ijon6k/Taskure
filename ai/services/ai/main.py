import hmac
from contextlib import asynccontextmanager

import structlog
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .routers import ai_modes, chat, embedding, health, providers, rag

load_dotenv()

log = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("ai_service.starting")
    yield
    log.info("ai_service.shutting_down")


app = FastAPI(
    title="Kanban AI Service",
    description="Internal LLM Gateway with OpenAI + Anthropic dual provider, RAG pipeline",
    version="0.1.0",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
)

# AI service is internal-only (called by Go API over the private container network).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Internal-Token"],
)


@app.middleware("http")
async def verify_internal_token(request: Request, call_next):
    if request.url.path == "/health":
        return await call_next(request)
    expected = settings.internal_service_token
    if expected:
        provided = request.headers.get("X-Internal-Token", "")
        if not hmac.compare_digest(provided, expected):
            return JSONResponse(
                status_code=401,
                content={"error": {"code": "UNAUTHORIZED", "message": "Invalid internal service token"}},
            )
    return await call_next(request)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    log.error("unhandled_exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "INTERNAL_ERROR", "message": "Internal server error"}},
    )


app.include_router(health.router, prefix="", tags=["health"])
app.include_router(chat.router, prefix="/api/ai/chat", tags=["chat"])
app.include_router(embedding.router, prefix="/api/ai/embedding", tags=["embedding"])
app.include_router(rag.router, prefix="/api/ai/rag", tags=["rag"])
app.include_router(providers.router, prefix="/api/ai/providers", tags=["providers"])
app.include_router(ai_modes.router, prefix="/api/ai", tags=["ai_modes"])


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("services.ai.main:app", host="0.0.0.0", port=5000, reload=True)
