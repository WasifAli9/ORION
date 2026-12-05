"""Azure Foundry chat client for the classification and generation calls."""

import logging
from dataclasses import dataclass

from openai import (
    APIConnectionError,
    APITimeoutError,
    AsyncAzureOpenAI,
    InternalServerError,
    RateLimitError,
)

from orion.config import Settings, get_settings

logger = logging.getLogger(__name__)

_RETRIABLE = (APIConnectionError, APITimeoutError, RateLimitError, InternalServerError)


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
            self._clients[cache_key] = AsyncAzureOpenAI(
                azure_endpoint=endpoint, api_key=key, api_version=api_version, timeout=60
            )
        return self._clients[cache_key]

    async def chat(
        self,
        messages: list[dict],
        deployment: Deployment,
        *,
        json_mode: bool = False,
        temperature: float = 0.3,
    ) -> str:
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
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        for i, (endpoint, key) in enumerate(self._endpoints):
            try:
                client = self._client(endpoint, key, deployment.api_version)
                response = await client.chat.completions.create(**kwargs)
                return response.choices[0].message.content or ""
            except _RETRIABLE as e:
                if i == len(self._endpoints) - 1:
                    raise
                logger.warning(f"{deployment.name} failed on endpoint {i + 1} ({type(e).__name__}); trying backup")
        raise RuntimeError("unreachable")
