"""Per-turn stage timing for ORION (SRS FR15.17, FR10.6). Ported from the Orion-1 prototype.

Steps used by the chat pipeline: RetrievalTime, GenerationTime, VerificationTime,
RetryGenerationTime. log_latency_summary() returns a dict that chat.py stores in
messages.timings.

Original notes:

Each main step (RetrievalTime, GenerationTime, VerificationTime, ...) logs
its own line as soon as it finishes, e.g.:

    RetrievalTime:0.21

and is also collected, so one combined line is logged once the reply has been
produced. That line also splits the message's time into LLMTime (the model calls
listed in LLM_STEPS) and AppTime (everything else: total minus LLMTime):

    RetrievalTime:0.21, GenerationTime:3.10, VerificationTime:0.01, LLMTime:3.10, AppTime:0.30, TotalTime:3.40

Scoped per asyncio task via a ContextVar: each
inbound message is handled within one task, so `start_latency_tracking()` at the top
of the handler and `log_latency_summary()` once the reply is sent stay isolated per
conversation. Without a started timeline, `record_step` and `log_latency_summary`
do nothing.
"""

import functools
import inspect
import time
from contextvars import ContextVar
from typing import Optional

import logging

logger = logging.getLogger(__name__)

_latency_ctx: ContextVar[Optional[dict]] = ContextVar("_latency_ctx", default=None)

# Steps that are model calls; their sum is reported as LLMTime.
LLM_STEPS = {
    "GenerationTime",
    "RetryGenerationTime",
    "VerificationLLMTime",
}


def start_latency_tracking() -> None:
    """Start a fresh timeline. Call once at the top of each inbound message handler."""
    _latency_ctx.set({"start": time.time(), "steps": []})


def record_step(name: str, seconds: float) -> None:
    """Log this step immediately (`Name:seconds`, matching the old per-step logs), and
    add it (in the order it finished) to the current message's timeline for the
    combined summary line logged at the end."""
    logger.info(f"{name}:{seconds}")
    timeline = _latency_ctx.get()
    if timeline is not None:
        timeline["steps"].append((name, seconds))


def timed_step(name: str):
    """Decorator recording a sync or async function's duration as a step."""

    def decorator(func):
        if inspect.iscoroutinefunction(func):

            @functools.wraps(func)
            async def async_wrapper(*args, **kwargs):
                start = time.time()
                try:
                    return await func(*args, **kwargs)
                finally:
                    record_step(name, time.time() - start)

            return async_wrapper

        @functools.wraps(func)
        def sync_wrapper(*args, **kwargs):
            start = time.time()
            try:
                return func(*args, **kwargs)
            finally:
                record_step(name, time.time() - start)

        return sync_wrapper

    return decorator


def log_latency_summary() -> dict:
    """Log every recorded step plus the total time since tracking started, then clear the
    timeline so a repeated call is a no-op.

    Returns the same data as a flat dict - step name -> summed seconds (a step recorded
    more than once, e.g. EmbeddingTime per chapter, is summed under one key), plus
    LLMTime/AppTime/TotalTime - so callers can persist it (e.g. to a CSV)
    in addition to the logged line. Existing callers that ignore the return value are
    unaffected. Returns {} if no timeline was started.
    """
    timeline = _latency_ctx.get()
    if timeline is None:
        return {}
    _latency_ctx.set(None)
    total = time.time() - timeline["start"]
    llm_time = sum(seconds for name, seconds in timeline["steps"] if name in LLM_STEPS)
    parts = [f"{name}:{seconds}" for name, seconds in timeline["steps"]]
    parts += [
        f"LLMTime:{llm_time}",
        f"AppTime:{total - llm_time}",
        f"TotalTime:{total}",
    ]
    logger.info(", ".join(parts))

    summary: dict = {}
    for name, seconds in timeline["steps"]:
        summary[name] = summary.get(name, 0.0) + seconds
    summary["LLMTime"] = llm_time
    summary["AppTime"] = total - llm_time
    summary["TotalTime"] = total
    return summary
