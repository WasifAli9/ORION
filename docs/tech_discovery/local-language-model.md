# Tech Discovery: A local language model

| | |
|---|---|
| **Status** | draft |
| **Release** | 0.1 |
| **Owner** | @Hassamra800 |
| **Last Updated** | 2026-12-13 |

## In plain terms

Today ORION's two AI calls go to Azure, which costs money and needs the internet. The SRS asks
for a second option: a model that runs on our own machine, so a presentation works without a paid
key (Module 7, FE-4; limitation LI-1). Our earlier prototypes already contain ready-made settings
for such a model. This document compares them and says which to copy.

Short answer: copy the **Orion-3 vLLM settings** (Qwen3.6-35B-A3B) for a machine with a large
NVIDIA graphics card. This laptop has no such card, so here only a small model can run, and only
as a fallback for presentations. No prototype measured the quality of any local model, so we must
measure it ourselves before we rely on one.

## Problem Statement

ORION needs a local model that can do both AI calls of a turn (ADR-0001) on the bank's documents:

- **Fit the prompt.** AI call 2 receives up to 30 passages of up to 512 tokens per topic
  (`PASSAGES_PER_TOPIC=30`, `CHUNK_TOKENS=512`): up to about 15,000 tokens for one topic and 30,000
  for two, plus the instructions and the chat history. A model with a shorter context cuts passages
  off, and the number check then fails more often.
- **Return JSON** for AI call 1 (ORION asks for `response_format: json_object`).
- **Answer in English, Urdu and Roman Urdu.**
- **Stay fast enough.** Azure's whole reply takes 4.75 s at P50
  ([report](../perf/2026-12-10-saved-chats-and-answer-cache.md)).
- **Plug in without new code paths.** ORION's client (`backend/src/orion/llm.py`) talks to Azure
  only. Every option below speaks the OpenAI API, so one optional server address is enough.

The SRS names Ollama as an example. Any server that speaks the OpenAI API meets the same need.

## Why Orion-3 uses a local model

Orion-3 does **not** answer its customers with a local model. Its Bank AL Habib chat uses Azure
(`gpt-4.1-mini` through `LLMClient`, with a backup region), as ORION does. Orion-3 runs local models
next to that chat, for five jobs:

| Job | Where in Orion-3 | What the local model does |
|---|---|---|
| **Test whether a small model can replace Azure** | `src/llm/evals/classification.py`, `question_answer.py`, `runner.py` | Sends the real Bank AL Habib classification prompt and test questions to a local server (`LLM_SERVER_URL`) and records the answers in Langfuse or Opik |
| **Grade recorded calls** (Meezan) | `src/projects/calls_evaluation/agent.py`, `deployments/litellm/config.meezan.yaml` | A LiteLLM proxy can send the grading to Azure, OpenRouter, Claude, a local vLLM (`vllm/qwen3.6-35b`) or a local llama.cpp (`llamacpp/qwen3-4b-instruct`). The default is `claude-sonnet-4-6` |
| **Teach a small model Roman Urdu** | `scripts/finetune_qwen.py`, `finetune_llama.py`, `evaluate_llm_judge.py`, notebooks | LoRA fine-tuning of Qwen2.5 and Llama 3.2 3B on Roman Urdu SFT and DPO data (the data is in Orion-5), then grading by an AI judge |
| **Local embeddings** | `src/llm/embeddings/providers.py`, `deployments/llama-swap/config.yaml` | `embeddinggemma-300m` through llama-swap; written but switched off |
| **Measure throughput** | `scripts/vllm_stress.py`, `llama_stress.py` | Many questions at once against the local server |

The reasons, from Orion-3's own documents:

1. **Banks may not let customer text leave their building.** The vLLM guide is written for
   "air-gapped" use: the model loads from a local folder with `HF_HUB_OFFLINE=1`, "safe to copy to
   any on-prem site via external media". *(Stated in `deployments/vllm/README.md`.)*
2. **Small models in production.** `docs/SLM_Inference_Layer.md` opens with "how we run Small
   Language Models (SLMs) in production", with setups for CPU only and for a GPU. *(Stated.)*
3. **Roman Urdu.** The fine-tuning work exists because hosted models handle Roman Urdu less well
   and cannot be retrained. *(Inferred from the scripts and datasets; no result is written down.)*
4. **Cost and choice.** The LiteLLM proxy lets one setting switch between paid and local models,
   so the same job can be compared on each. *(Inferred from `config.meezan.yaml`.)*

```mermaid
flowchart LR
    C([Customer chat]) --> AZ[Azure gpt-4.1-mini<br/>answers customers]
    E[Evaluations of<br/>classification and answers] --> L[Local server<br/>llama.cpp or vLLM]
    G[Grading recorded calls] --> P{LiteLLM proxy}
    P --> AZ2[Azure, OpenRouter, Claude]
    P --> L
    F[Roman Urdu fine-tuning] --> L
```

For ORION the reason is simpler and smaller: the SRS wants presentations that run without a paid
key. Keeping customer text on our own machine (ADR-0005) and lower cost are side benefits.

## Options Evaluated

Orion-5's `deployments/` folder is a copy of Orion-3's, except for the vLLM settings. That leaves
three real options.

| | A. Orion-3 vLLM | B. Orion-5 vLLM | C. llama-swap on CPU (Orion-3 = Orion-5) |
|---|---|---|---|
| Model | Qwen3.6-35B-A3B, AWQ 4-bit | gpt-oss-20b | Qwen2.5-3B-Instruct, Q4_K_M (GGUF) |
| Image | `vllm/vllm-openai:cu130-nightly` | `vllm/vllm-openai:v0.17.1` | `ghcr.io/mostlygeek/llama-swap:v190-cpu-b8006` |
| Hardware | NVIDIA GPU, about 24 GB | NVIDIA GPU, about 16 GB | CPU, about 3 GB of RAM |
| Context (`MAX_MODEL_LEN` / `--ctx-size`) | **95,000** | 8,192 | 8,192 |
| Chats at once (`MAX_NUM_SEQS`) | 1 | 16 | 1 |
| Works without internet | Yes, from a local folder | No, downloads at start with a Hugging Face token | Yes |
| Extras | Tool-call and reasoning parsers (`qwen3_coder`, `qwen3`) | Open WebUI test page with no login | Embedding model ready, commented out |
| Measured quality on bank questions | None | None | None |

### Option A: Orion-3 vLLM (Qwen3.6-35B-A3B)

- **For:** the only option whose context holds ORION's prompt; the strongest model; works with no
  internet; the same model is also on OpenRouter, so it can be tried before buying hardware.
- **Against:** needs a large NVIDIA card; `MAX_NUM_SEQS=1` makes a second customer wait for the
  first; a nightly image can change under us.
- **Cost:** no per-question price. A GPU machine or a rented GPU instead.

### Option B: Orion-5 vLLM (gpt-oss-20b)

- **For:** smaller card; 16 chats at once; a test page.
- **Against:** 8,192 tokens cannot hold 30 passages, so ORION would have to send fewer; needs
  the internet and a token at start; the test page has no login.

### Option C: llama-swap on CPU (Qwen2.5-3B)

- **For:** the only option that runs on this laptop (Intel i5-10310U, 8 cores, 14 GB of RAM, about
  2 GB free, no NVIDIA card).
- **Against:** 8,192 tokens is too short; a 3B model is weak at Urdu and Roman Urdu and at JSON;
  on this CPU an answer would take tens of seconds. The SRS example, Llama 3.1 8B, needs about
  5 GB of free RAM, more than this laptop has free.

## Recommendation

**Option A, the Orion-3 vLLM settings, with two changes:** set `MAX_NUM_SEQS` to about 8, and pin
the image to a released version instead of `cu130-nightly`. Use **Option C** only as a fallback to
show a presentation on this laptop, and say on screen that it is a small model.

Before either is used, ORION needs one optional setting for a local server address (an OpenAI-API
client next to the Azure one), and the same 40 fee questions run on it as on Azure
([2026-12-09 report](../testing/2026-12-09-answer-length-and-speed.md)). No ADR yet: the choice is
easy to undo while the local model is only for presentations.

```mermaid
flowchart TD
    Q{Machine has an NVIDIA<br/>card with 24 GB or more?}
    Q -- yes --> A[Option A: Orion-3 vLLM,<br/>MAX_NUM_SEQS 8, pinned image]
    Q -- no --> C[Option C: llama-swap,<br/>presentation fallback only]
    A --> M[Run the 40 fee questions;<br/>compare with Azure]
    C --> M
```

## Open Questions

| Question | How to answer it |
|---|---|
| Which machine runs the model: a university GPU, a rented GPU, or none? | Ask the supervisor; needs an owner decision |
| Does Qwen3.6-35B-A3B answer the fee questions as well as `gpt-4.1-mini`, and how fast? | A spike: run the 40 questions through OpenRouter first, then on the machine |
| Does the number check pass as often with a local model? | Same spike; count retries and "cannot confirm" outcomes |
| Is a 3B model good enough for a presentation in Roman Urdu? | A short spike on this laptop with 10 questions |
| Should embeddings be local too (SRS FE-5)? | Changing embeddings means loading all documents again; a separate spike |

## Spike Results

None yet. The prototypes contain setup files and stress scripts for these models but no recorded
results for any of them.
