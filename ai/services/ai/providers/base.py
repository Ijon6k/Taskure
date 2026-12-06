import ipaddress
import socket
from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse, urlunparse

from ..config import settings
from ..types import Messages, ToolSchema

_HOST_GATEWAY = "host.docker.internal"

_BLOCKED_HOSTS = {
    "postgres",
    "kanban-postgres",
    "kanban-postgres-dev",
    "seaweedfs",
    "kanban-seaweedfs",
    "kanban-seaweedfs-dev",
    "api",
    "kanban-api",
    "kanban-api-dev",
    "ai",
    "kanban-ai",
    "kanban-ai-dev",
    "caddy",
    "web",
    "redis",
    "metadata",
    "metadata.google.internal",
    "metadata.goog",
}


def validate_endpoint_url(raw_url: str | None) -> None:
    """Reject non-HTTP(S), metadata, internal container, and unallowlisted private IPs."""
    if not raw_url or not raw_url.strip():
        return
    parsed = urlparse(raw_url.strip())
    if parsed.scheme.lower() not in ("http", "https"):
        raise ValueError("Endpoint must use http or https")
    if parsed.username or parsed.password:
        raise ValueError("Endpoint must not contain embedded credentials")

    host = (parsed.hostname or "").lower()
    if not host:
        raise ValueError("Endpoint is missing a hostname")
    if host in _BLOCKED_HOSTS:
        raise ValueError("Endpoint host is blocked")

    allow_local = settings.allow_local_llm_hosts
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_link_local or ip.is_multicast or ip.is_unspecified:
            raise ValueError("Endpoint IP is blocked")
        if not allow_local and (ip.is_private or ip.is_loopback):
            raise ValueError("Private/loopback endpoints are disabled")
        return
    except ValueError as exc:
        if "blocked" in str(exc) or "disabled" in str(exc):
            raise

    if not allow_local and (
        host in ("localhost", _HOST_GATEWAY)
        or host.endswith(".local")
        or host.endswith(".internal")
    ):
        raise ValueError("Private/local endpoints are disabled")


def _resolve_host(url: str) -> str:
    """Safely rewrite exact localhost / 127.0.0.1 hostnames to host.docker.internal inside Docker."""
    if not url:
        return url
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if host not in ("localhost", "127.0.0.1"):
        return url
    try:
        socket.gethostbyname(_HOST_GATEWAY)
    except OSError:
        return url

    netloc = _HOST_GATEWAY
    if parsed.port:
        netloc = f"{_HOST_GATEWAY}:{parsed.port}"
    return urlunparse(parsed._replace(netloc=netloc))


@dataclass
class ProviderConfig:
    api_key: str
    endpoint: str | None = None
    model: str = "gpt-4o"
    provider: str = "openai"
    temperature: float = 0.7
    max_tokens: int = 4096
    top_p: float = 1.0


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any] = field(default_factory=dict)


@dataclass
class CompletionResult:
    content: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    tool_calls: list[ToolCall] | None = None


class BaseProvider(ABC):
    def __init__(self, config: ProviderConfig):
        self.config = config
        if self.config.endpoint:
            validate_endpoint_url(self.config.endpoint)
            self.config.endpoint = _resolve_host(self.config.endpoint)

    @abstractmethod
    async def complete(self, messages: Messages, **kwargs) -> CompletionResult:
        """Complete a conversation."""
        ...

    @abstractmethod
    def stream(self, messages: Messages, **kwargs) -> AsyncIterator[str]:
        """Return an async iterator of text chunks."""
        raise NotImplementedError

    @abstractmethod
    async def embed(self, text: str, model: str | None = None) -> list[float]:
        ...

    async def embed_batch(self, texts: list[str], model: str | None = None) -> list[list[float]]:
        res = []
        for t in texts:
            res.append(await self.embed(t, model))
        return res

    @abstractmethod
    async def test_connection(self) -> None:
        """Raise on failure — used by the provider test endpoint."""
        ...

    async def close(self) -> None:
        """Close underlying HTTP client resources."""
        return None

    @staticmethod
    def _tool_schemas(kwargs: dict[str, Any]) -> list[ToolSchema] | None:
        tools = kwargs.get("tools")
        return tools if tools else None
