"""Azure embeddings: the numbers that let Qdrant search by meaning."""

from functools import partial

from openai import AsyncAzureOpenAI

from orion.config import Settings, get_settings
from orion.llm import azure_client, first_success

SEARCH_BACKUP_AFTER = 2


class AzureEmbedder:
    """Uses the same endpoints and keys as the chat models, with the second as a backup."""

    def __init__(
        self, settings: Settings | None = None, max_retries: int = 1, backup_after: float | None = SEARCH_BACKUP_AFTER
    ):
        s = settings or get_settings()
        self.model = s.AZURE_OPENAI_EMBEDDINGS_MODEL
        self.backup_after = backup_after
        self._clients = [
            azure_client(url, key, s.AZURE_OPENAI_EMBEDDINGS_MODEL_API_VERSION, max_retries)
            for url, key in (
                (s.FOUNDRY_PRIMARY_ENDPOINT, s.FOUNDRY_PRIMARY_API_KEY),
                (s.FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1, s.FOUNDRY_SECONDARY_BACKUP_API_KEY_1),
            )
            if url and key
        ]

    async def embed(self, texts: list[str]) -> list[list[float]]:
        async def ask(client: AsyncAzureOpenAI) -> list[list[float]]:
            response = await client.embeddings.create(model=self.model, input=texts)
            return [item.embedding for item in response.data]

        return await first_success([partial(ask, client) for client in self._clients], self.backup_after)
