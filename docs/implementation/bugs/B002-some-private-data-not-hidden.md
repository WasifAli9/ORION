---
fix: Some ways of writing a PIN, OTP or CVV are not hidden from the AI
status: done
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-07
updated: 2026-12-07
depends_on: []
---

# Some ways of writing a PIN, OTP or CVV are not hidden from the AI

## In plain terms

ORION promises to hide private data before any text goes to the AI (ADR-0005). It hid "my pin
is 1234" but not "1234 is my pin". A customer who typed it the second way would have sent their
PIN to an outside AI service. No real customer was affected: ORION has never made a real AI call.

## Summary

- **Steps to reproduce:** pass each message below to `mask_pii()` in `backend/src/orion/pii.py`.
- **Expected:** the private value is replaced by a label such as `[PIN]`.
- **Actual:** the message came back unchanged.

| Message | Why it was missed |
|---|---|
| "1234 is my pin", "123 is my cvv" | The value comes before its name |
| "otp aya hai 5678 please" | "aya" was not expected between the name and the value |
| "cvv eight three seven" | Spoken digits were only read in runs of four or more words |
| "pin double four triple seven" | Same: two spoken words, but five digits |
| "my passport is ab 1234567" | A space inside the passport number |
| "meri tareekh e paidaish 12-05-1990 hai" | Only the spelling "pedaish" was known |

Found by running the Orion-1 masking cases against ORION.

## Fix

In `backend/src/orion/pii.py`: a rule for values that come before their name, spoken runs counted
by digits instead of words, a spoken CVV rule, "aya" / "mila" after "otp", an optional space in
passport numbers, and the second spelling of "paidaish".

The rules are still patterns, so an unusual wording can slip through. Add each new one to the
test list.

## Test Cases

- `backend/tests/test_pii_cases.py`: the 7 messages and 6 variants (such as "cvv double four seven") failed before the fix and pass
  after it. Ordinary messages such as "I paid 500 my pin is not working" stay unchanged.

## Files Affected

`backend/src/orion/pii.py`, `backend/tests/test_pii_cases.py`.

## References

ADR-0005.
