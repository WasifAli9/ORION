"""Azure embeddings: the numbers that let Qdrant search by meaning."""

import logging

from openai import AsyncAzureOpenAI

from orion.config import Settings, get_settings
from orion.llm import RETRIABLE

logger = logging.getLogger(__name__)


class AzureEmbedder:
    """Uses the same endpoints and keys as the chat models, with the second as a backup."""

    def __init__(self, settings: Settings | None = None, max_retries: int = 1):
        s = settings or get_settings()
        self.model = s.AZURE_OPENAI_EMBEDDINGS_MODEL
        self._clients = [
            AsyncAzureOpenAI(
                azure_endpoint=url,
                api_key=key,
                api_version=s.AZURE_OPENAI_EMBEDDINGS_MODEL_API_VERSION,
                max_retries=max_retries,
                timeout=60,
            )
            for url, key in (
                (s.FOUNDRY_PRIMARY_ENDPOINT, s.FOUNDRY_PRIMARY_API_KEY),
                (s.FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1, s.FOUNDRY_SECONDARY_BACKUP_API_KEY_1),
            )
            if url and key
        ]

    async def embed(self, texts: list[str]) -> list[list[float]]:
        if not self._clients:
            raise RuntimeError("No Foundry endpoint with an API key is configured")
        for client in self._clients:
            try:
                response = await client.embeddings.create(model=self.model, input=texts)
                return [item.embedding for item in response.data]
            except RETRIABLE as e:
                if client is self._clients[-1]:
                    raise
                logger.warning(f"{self.model} failed ({type(e).__name__}); trying the backup")
        raise RuntimeError("unreachable")
