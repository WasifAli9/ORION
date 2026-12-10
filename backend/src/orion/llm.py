"""Azure Foundry chat client for the classification and generation calls."""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from functools import partial
from typing import TypeVar

from openai import (
    DEFAULT_CONNECTION_LIMITS,
    APIConnectionError,
    APITimeoutError,
    AsyncAzureOpenAI,
    DefaultAsyncHttpxClient,
    InternalServerError,
    RateLimitError,
    Timeout,
)

from orion.config import Settings, get_settings

logger = logging.getLogger(__name__)

RETRIABLE = (APIConnectionError, APITimeoutError, RateLimitError, InternalServerError)

# Seconds without a reply before the backup endpoint is asked too. Most replies are faster.
CLASSIFICATION_BACKUP_AFTER = 2
GENERATION_BACKUP_AFTER = 4
# Opening a connection to Azure takes over a second, so keep it open between a customer's messages.
KEEP_CONNECTION_SECONDS = 180

T = TypeVar("T")


def azure_client(endpoint: str, key: str, api_version: str, max_retries: int = 1) -> AsyncAzureOpenAI:
    timeout = Timeout(30, connect=5)
    limits = type(DEFAULT_CONNECTION_LIMITS)(
        max_connections=100, max_keepalive_connections=20, keepalive_expiry=KEEP_CONNECTION_SECONDS
    )
    return AsyncAzureOpenAI(
        azure_endpoint=endpoint,
        api_key=key,
        api_version=api_version,
        max_retries=max_retries,
        timeout=timeout,
        http_client=DefaultAsyncHttpxClient(limits=limits, timeout=timeout),
    )


async def first_success(calls: list[Callable[[], Awaitable[T]]], backup_after: float | None) -> T:
    """The first reply. The next call starts when the one before fails, or is silent for backup_after seconds."""
    waiting = list(calls)
    running: set[asyncio.Task] = set()
    error: Exception | None = None
    try:
        while waiting or running:
            if waiting:
                running.add(asyncio.ensure_future(waiting.pop(0)()))
            timeout = backup_after if waiting else None
            done, running = await asyncio.wait(running, timeout=timeout, return_when=asyncio.FIRST_COMPLETED)
            if not done:
                logger.warning(f"No reply after {backup_after}s; asking the backup too")
            for task in done:
                try:
                    return task.result()
                except RETRIABLE as e:
                    error = e
                    logger.warning(f"Azure call failed ({type(e).__name__})")
        raise error or RuntimeError("No Foundry endpoint with an API key is configured")
    finally:
        for task in running:
            task.cancel()


@dataclass(frozen=True)
class Deployment:
    name: str
    api_version: str
    is_reasoning: bool
    max_tokens: int
    reasoning_effort: str | None = None


def classification_deployment(s: Settings) -> Deployment:
    return Deployment(
        s.FOUNDRY_CLASSIFICATION_DEPLOYMENT_NAME,
        s.FOUNDRY_CLASSIFICATION_API_VERSION,
        s.FOUNDRY_CLASSIFICATION_IS_REASONING,
        s.FOUNDRY_CLASSIFICATION_MAX_TOKENS,
    )


def generation_deployment(s: Settings) -> Deployment:
    return Deployment(
        s.FOUNDRY_GENERATION_DEPLOYMENT_NAME,
        s.FOUNDRY_GENERATION_API_VERSION,
        s.FOUNDRY_GENERATION_IS_REASONING,
        s.FOUNDRY_GENERATION_MAX_TOKENS,
        s.FOUNDRY_GENERATION_REASONING_EFFORT or None,
    )


class FoundryLLM:
    """chat(messages, deployment) -> text. One client per (endpoint, api_version)."""

    def __init__(self, settings: Settings | None = None):
        s = settings or get_settings()
        self._endpoints = [
            (url, key)
            for url, key in (
                (s.FOUNDRY_PRIMARY_ENDPOINT, s.FOUNDRY_PRIMARY_API_KEY),
                (s.FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1, s.FOUNDRY_SECONDARY_BACKUP_API_KEY_1),
            )
            if url and key
        ]
        self._clients: dict[tuple[str, str], AsyncAzureOpenAI] = {}

    def _client(self, endpoint: str, key: str, api_version: str) -> AsyncAzureOpenAI:
        cache_key = (endpoint, api_version)
        if cache_key not in self._clients:
            self._clients[cache_key] = azure_client(endpoint, key, api_version)
        return self._clients[cache_key]

    async def chat(
        self,
        messages: list[dict],
        deployment: Deployment,
        *,
        json_mode: bool = False,
        temperature: float = 0.3,
    ) -> str:
        kwargs = self._request(messages, deployment, temperature)
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        async def ask(endpoint: str, key: str) -> str:
            response = await self._client(endpoint, key, deployment.api_version).chat.completions.create(**kwargs)
            return response.choices[0].message.content or ""

        backup_after = CLASSIFICATION_BACKUP_AFTER if json_mode else GENERATION_BACKUP_AFTER
        return await first_success([partial(ask, url, key) for url, key in self._endpoints], backup_after)

    async def stream(self, messages: list[dict], deployment: Deployment, *, temperature: float = 0.3):
        """The reply in pieces, as Azure writes it. The backup is asked when no first piece arrives in time."""
        kwargs = self._request(messages, deployment, temperature)

        async def ask(endpoint: str, key: str):
            client = self._client(endpoint, key, deployment.api_version)
            response = await client.chat.completions.create(**kwargs, stream=True)
            pieces = (c.choices[0].delta.content async for c in response if c.choices and c.choices[0].delta.content)
            return await anext(pieces, ""), pieces

        calls = [partial(ask, url, key) for url, key in self._endpoints]
        first, pieces = await first_success(calls, GENERATION_BACKUP_AFTER)
        yield first
        async for piece in pieces:
            yield piece

    def _request(self, messages: list[dict], deployment: Deployment, temperature: float) -> dict:
        if not self._endpoints:
            raise RuntimeError("No Foundry endpoint with an API key is configured in .env")
        kwargs: dict = {"model": deployment.name, "messages": messages}
        if deployment.is_reasoning:
            kwargs["max_completion_tokens"] = deployment.max_tokens
            if deployment.reasoning_effort:
                kwargs["reasoning_effort"] = deployment.reasoning_effort
        else:
            kwargs["max_tokens"] = deployment.max_tokens
            kwargs["temperature"] = temperature
        return kwargs
