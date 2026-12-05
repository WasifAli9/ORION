---
status: accepted
---

# Private data is hidden before any AI call

Before any customer text reaches the AI (the current message and every earlier message in the
conversation), ORION replaces private data with labels: "my CNIC is 42101-1234567-1" becomes
"my CNIC is [CNIC]". This covers CNIC, card numbers, CVV, OTP, PIN, account numbers, IBAN,
passport numbers, date of birth and similar, written in English, Roman Urdu or Urdu, and digits
spoken as words ("char teen do ek").

```mermaid
flowchart LR
    T[Customer text] --> P[Hide private data]
    P --> A[AI calls]
    P --> L[Logs and history]
```

## Why this is not obvious

The AI runs on an outside service. Customers often paste private details even when nobody asks
for them. Hiding data only in the current message is not enough: earlier messages are sent to
the AI again as history.

## Considered options

**Tell customers not to share private data.** Rejected: they share it anyway.

**Hide it only in the current message.** Rejected: the history would still carry it.

**Hide it in every message, inside the answer pipeline itself.** Chosen, so no caller can forget.

## Consequences

Amounts, normal dates and short numbers stay readable, because the AI needs them to answer.
The rules are pattern-based, so a very unusual format can slip through; the tests list the
formats covered.
