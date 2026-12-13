"""Load test the chat with fake AI: no Azure call is made, everything else (Redis, Qdrant, PostgreSQL) is real.

    uv run python scripts/mock_load_test.py serve                 # API on :8001 with fake AI
    uv run python scripts/mock_load_test.py run --users 50 --turns 3

Fake delays copy the live ones roughly: classification 0.8 s, embedding 0.15 s, generation 1.5 s in pieces.
"""

import argparse
import asyncio
import json
import random
import statistics
import time
import uuid

CLASSIFY_S, EMBED_S, FIRST_PIECE_S, PIECE_S, PIECES = 0.8, 0.15, 0.6, 0.05, 18
TOPICS = ["deposit", "digital", "branches", "consumer-banking", "schedule-of-charges"]
ANSWER = "You can open an account at any branch with your identity card and a recent photograph. "


class FakeLLM:
    async def chat(self, messages, deployment, *, json_mode=False, temperature=0.3) -> str:
        await asyncio.sleep(CLASSIFY_S if json_mode else 0.3)
        if not json_mode:
            return "A short summary of the chat."
        question = messages[-1]["content"]
        return json.dumps({t: question for t in random.sample(TOPICS, random.randint(1, 2))})

    async def stream(self, messages, deployment, *, temperature=0.3):
        await asyncio.sleep(FIRST_PIECE_S)
        words = (ANSWER * 2).split(" ")
        step = max(1, len(words) // PIECES)
        for i in range(0, len(words), step):
            yield " ".join(words[i : i + step]) + " "
            await asyncio.sleep(PIECE_S)


class FakeEmbedder:
    async def embed(self, texts):
        await asyncio.sleep(EMBED_S)
        return [[random.uniform(-1, 1) for _ in range(3072)] for _ in texts]


def serve(port: int) -> None:
    import uvicorn

    from orion import api

    api.FoundryLLM = lambda settings: FakeLLM()
    real_retriever = api.Retriever
    api.Retriever = lambda settings: real_retriever(settings=settings, embedder=FakeEmbedder())
    uvicorn.run(api.app, host="127.0.0.1", port=port, log_level="warning")


QUESTIONS = ["How do I open an account?", "What documents do I need?", "How long does a card take to arrive?",
             "Can I change my address online?", "What are your branch timings?"]


async def user(url: str, origin: str, turns: int, out: list) -> None:
    import websockets

    async with websockets.connect(url, origin=origin, max_size=None, open_timeout=30) as ws:
        while json.loads(await ws.recv()).get("type") != "session":
            pass
        for _ in range(turns):
            # A unique tail keeps the answer cache from short-cutting the pipeline.
            text = f"{random.choice(QUESTIONS)} ref {uuid.uuid4().hex[:6]}"
            start, first = time.perf_counter(), None
            await ws.send(json.dumps({"type": "message", "text": text, "client_id": uuid.uuid4().hex}))
            while True:
                msg = json.loads(await asyncio.wait_for(ws.recv(), 60))
                kind = msg.get("type")
                if kind == "partial" and first is None:
                    first = time.perf_counter() - start
                if kind in ("answer", "escalated", "error", "clarify"):
                    out.append((f"error: {msg.get('message')}" if kind == "error" else kind, first, time.perf_counter() - start))
                    break


def pct(values: list[float], p: int) -> str:
    if not values:
        return "-"
    values = sorted(values)
    return f"{values[min(len(values) - 1, int(len(values) * p / 100))]:.2f}"


async def run(port: int, users: int, turns: int, origin: str) -> None:
    url, out = f"ws://127.0.0.1:{port}/ws/chat", []
    start = time.perf_counter()
    results = await asyncio.gather(*[user(url, origin, turns, out) for _ in range(users)], return_exceptions=True)
    wall = time.perf_counter() - start
    failed = [r for r in results if isinstance(r, Exception)]
    totals = [t for _, _, t in out]
    firsts = [f for _, f, _ in out if f is not None]
    kinds = {k: sum(1 for x in out if x[0] == k) for k in {x[0] for x in out}}
    print(f"users {users}, turns each {turns}, wall {wall:.1f} s, replies {len(out)}, "
          f"throughput {len(out) / wall:.1f} replies/s")
    print(f"reply types {kinds}; users that crashed {len(failed)}" + (f" (first: {failed[0]!r})" if failed else ""))
    print(f"{'':16}{'P50':>7}{'P90':>7}{'P95':>7}{'max':>7}  (seconds)")
    for name, v in (("first line", firsts), ("full reply", totals)):
        print(f"{name:16}{pct(v, 50):>7}{pct(v, 90):>7}{pct(v, 95):>7}{(max(v) if v else 0):>7.2f}")
    if totals:
        print(f"floor from fake AI alone ≈ {CLASSIFY_S + EMBED_S + FIRST_PIECE_S + PIECES * PIECE_S:.2f} s; "
              f"mean {statistics.mean(totals):.2f} s")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["serve", "run"])
    p.add_argument("--port", type=int, default=8001)
    p.add_argument("--users", type=int, default=20)
    p.add_argument("--turns", type=int, default=3)
    p.add_argument("--origin", default="http://localhost:5173")
    a = p.parse_args()
    serve(a.port) if a.mode == "serve" else asyncio.run(run(a.port, a.users, a.turns, a.origin))
