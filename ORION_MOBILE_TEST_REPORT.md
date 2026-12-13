# ORION Mobile — Test Report

**Date:** 13 December 2026  
**App:** `Mobile/`  
**Git:** No commit / no push (per plan)

## Environment

| Item | Value |
|---|---|
| OS | Windows 10 |
| Node / npm | Project-local via Expo |
| Expo | SDK ~58.1 |
| React Native | 0.88.2 |
| Typecheck | `npx tsc --noEmit` — **pass** (exit 0) |
| Backend for live API | Requires local FastAPI (`EXPO_PUBLIC_API_URL`) |

## Build / tool checks

| Check | Result |
|---|---|
| `create-expo-app` blank-typescript | Pass |
| Navigation / SecureStore / DocumentPicker install | Pass |
| TypeScript strict compile | Pass |
| Android emulator / device run | **Not executed in this session** — start with `npm start` then `a` |
| iOS simulator | **N/A on Windows** — use Expo Go on a Mac or device |

## Functional mapping (against web APIs)

| Area | Result | Notes |
|---|---|---|
| Guest chat WS | Code-complete | Needs live backend to Functionally Test |
| Staff login | Code-complete | Same contract as web admin |
| Dashboard / Analytics | Code-complete | Real `/api/metrics` only |
| Escalations | Code-complete | |
| Live operator WS | Code-complete | |
| Sessions / Conversations | Code-complete | |
| Knowledge | Code-complete | Multipart upload; test on device carefully |
| Team / Settings | Code-complete | |
| Voice shell | Pass (by design) | Controls disabled; no fake calls |
| Evaluation screens | N/A | No API |

## Design

- Blueprint layout patterns (list / detail / form / dashboard / sheets).
- Colours reminted: Royal Navy `#17263D`, Brass `#B49A66`, Alabaster `#E8E4DA`, Soft White `#F8F7F2`.
- No Inspect360 teal or logos.

## Known issues / limits

1. **Voice:** UI shell only — SIP/LiveKit not in backend.
2. **Path:** Expo app root is `Mobile/` (blueprint kit lives in a subfolder).
3. **Device QA:** Physical Android/iOS runs and design pixel-check against blueprint screenshots remain for a device session.
4. **RTL:** Urdu sets `I18nManager` RTL; may need app reload on some devices to fully apply.
5. **Fonts:** System fonts used (blueprint default); Poppins/Inter not bundled (licensing/paths unresolved in audit).

## How to re-run checks

```bash
cd Mobile
npx tsc --noEmit
npm start
# Point EXPO_PUBLIC_API_URL at running ORION FastAPI, then exercise guest chat + staff login.
```
