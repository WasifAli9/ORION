# Performance Reports

Measured latency and quality reports. Every figure states its sample size and the command that reproduces it (see `AGENTS.md`, Measurement).

## Index

| Document | Title |
|----------|-------|
| [2026-12-10](2026-12-10-saved-chats-and-answer-cache.md) | Saved chats: P50 4.75 s, P90 8.53 s (53 answers); number check 0.02 s; cache 0.00 s instead of 7.81 s |
| [2026-12-10](2026-12-10-streaming-and-clarifying.md) | Streaming: first line 0.27 s (P50) before the full answer, up to 3.05 s; clarifying question asked on 2 of 4 broad questions (15 questions) |
| [2026-12-10](2026-12-10-word-search.md) | Meaning only vs meaning and words: search tied 8/10; cards named 6,3,7 vs 0,4,6; locker fee right 2/3 vs 0/3 (3 tries) |
| [2026-12-11](2026-12-11-retrieval-and-number-check-benchmarks.md) | Search finds the right document first 0.84 (meaning) vs 0.88 (meaning and words), 76 FAQ questions; number check catches 68% of changed numbers (84% of money and percentages), 1% false alarms, 2,000 sentences |
