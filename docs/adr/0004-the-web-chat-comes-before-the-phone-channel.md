---
status: accepted
---

# The web chat is built and shown before the phone channel

ORION will answer by web chat and by phone. We build the web chat first and demonstrate it on
10 December 2026. The phone channel (SIP, LiveKit, speech to text, text to speech) starts after
that demo.

```mermaid
flowchart LR
    A[Web chat built] --> B[Chat demo<br/>10 Dec 2026]
    B --> C[Phone channel:<br/>calls, speech in, speech out]
    C --> D[Same answer pipeline<br/>used by both]
```

## Why this is not obvious

The phone channel is what makes ORION different from a normal chatbot, so it is tempting to
start there. But it depends on things we do not control yet (a SIP provider for Pakistani
numbers, speech models for Urdu), and none of our earlier prototypes had live calls.

The web chat needs the same core (search, answer, check, escalation), and most of that core
already existed in our prototypes. Building it first gives a working product soon and a tested
core that the phone channel can reuse unchanged.

## Considered options

**Phone first.** Rejected: highest risk, nothing to show if the SIP provider or speech quality
holds it up.

**Both at once.** Rejected: two people cannot finish both well by the demo.

**Chat first, then phone on the same core.** Chosen.

## Consequences

The answer pipeline must not depend on the chat channel, so the phone channel can call it the
same way. Speed is measured per stage from the start, because the phone channel will need it.
