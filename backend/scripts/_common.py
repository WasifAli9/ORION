"""Shared by the scripts that make real AI calls."""

from orion.config import get_settings
from orion.llm import FoundryLLM
from orion.logs import setup_logging
from orion.pipeline import RAGPipeline
from orion.prompts import build_classification_prompt
from orion.retrieval import Retriever
from orion.topics import publish_topics


def require_ai_key() -> None:
    s = get_settings()
    if not (
        (s.FOUNDRY_PRIMARY_ENDPOINT and s.FOUNDRY_PRIMARY_API_KEY)
        or (s.FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1 and s.FOUNDRY_SECONDARY_BACKUP_API_KEY_1)
    ):
        raise SystemExit("No Foundry endpoint with an API key is set, so no AI call can run. See docs/known-issues.md.")


def build_pipeline(redis=None) -> RAGPipeline:
    """The real answer pipeline: Foundry, Qdrant and the query-engine topics."""
    require_ai_key()
    s = get_settings()
    setup_logging(console=False)
    publish_topics(s)
    return RAGPipeline(FoundryLLM(s), Retriever(settings=s), build_classification_prompt, redis=redis, settings=s)
