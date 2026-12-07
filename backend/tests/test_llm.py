"""Choosing between the main and the backup endpoint."""

import asyncio
import time

import httpx
import pytest
from openai import APIConnectionError, AuthenticationError

from orion.llm import azure_client, first_success

REQUEST = httpx.Request("POST", "http://test")


def call(result, seconds=0.0, started=None):
    async def run():
        if started is not None:
            started.append(result)
        await asyncio.sleep(seconds)
        if isinstance(result, Exception):
            raise result
        return result

    return run


def test_backup_is_not_called_when_the_main_one_is_quick():
    started = []
    calls = [call("main", started=started), call("backup", started=started)]
    assert asyncio.run(first_success(calls, backup_after=0.5)) == "main"
    assert started == ["main"]


def test_backup_wins_when_the_main_one_hangs():
    start = time.time()
    assert asyncio.run(first_success([call("main", 30), call("backup")], backup_after=0.05)) == "backup"
    assert time.time() - start < 5


def test_slow_main_answer_still_counts_after_the_backup_started():
    assert asyncio.run(first_success([call("main", 0.1), call("backup", 30)], backup_after=0.02)) == "main"


def test_connection_error_goes_to_the_backup_at_once():
    broken = call(APIConnectionError(request=REQUEST))
    assert asyncio.run(first_success([broken, call("backup")], backup_after=30)) == "backup"
    with pytest.raises(APIConnectionError):
        asyncio.run(first_success([broken, broken], backup_after=30))


def test_a_wrong_key_is_not_hidden_by_the_backup():
    wrong_key = AuthenticationError("no", response=httpx.Response(401, request=REQUEST), body=None)
    with pytest.raises(AuthenticationError):
        asyncio.run(first_success([call(wrong_key), call("backup")], backup_after=30))


def test_azure_client_can_be_created():
    client = azure_client("https://example.openai.azure.com", "key", "2025-01-01-preview")
    assert (client.max_retries, client.timeout.connect) == (1, 5)
