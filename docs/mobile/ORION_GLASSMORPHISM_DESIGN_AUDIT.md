# ORION Glassmorphism — Design Audit

**Date:** 13 December 2026  
**App root:** [`Mobile/`](../../Mobile/)  
**Scope:** Visual design system only. No API, auth, WebSocket, or navigation destination changes. No commit/push.

---

## 1. Current architecture

| Layer | Location | Finding |
|---|---|---|
| Theme | `Mobile/src/theme/ThemeContext.tsx` | Light / dark / auto; AsyncStorage persistence |
| Colours | `Mobile/src/tokens/colors.ts` | ORION navy / brass / alabaster already reminted |
| Spacing / radii / shadows | `tokens/spacing.ts`, `radii.ts`, `shadows.ts` | Blueprint structure; opaque elevation |
| Shared UI | `components/` Card, Button, Input, ScreenHeader, SelectSheet, Badge | Flat opaque fills; no blur |
| Screens | `screens/guest`, `auth`, `staff`, `showcase` | Each sets `backgroundColor: colors.background` |
| Tabs | `navigation/StaffTabs.tsx` | Solid tab bar (`softWhite` / `card`) |
| Deps | `package.json` | Expo 58 — **no** `expo-blur` / `expo-linear-gradient` yet |

---

## 2. Screen and surface inventory

| # | Surface | Path | Current chrome | Glass target |
|---|---|---|---|---|
| 1 | Guest Chat | `screens/guest/ChatScreen.tsx` | Opaque header, bubbles, composer | Frosted header + composer; readable bubbles |
| 2 | About | `screens/guest/AboutScreen.tsx` | Flat Card | ScreenBackground + glass Card |
| 3 | Login | `screens/auth/LoginScreen.tsx` | Opaque card form | Glass form card |
| 4 | Dashboard | `screens/staff/DashboardScreen.tsx` | Opaque metric cards | Glass metric / filter panels |
| 5 | Escalations | `screens/staff/EscalationsScreen.tsx` | Opaque list cards | Glass cards / list treatment |
| 6 | Escalation detail | `screens/staff/EscalationDetailScreen.tsx` | Opaque cards | Glass panels + forms |
| 7 | Live chat | `screens/staff/LiveChatScreen.tsx` | Opaque composer | Frosted composer; readable bubbles |
| 8 | Sessions | `screens/staff/SessionsScreen.tsx` | Opaque cards | Glass cards |
| 9 | Conversations | `screens/staff/ConversationsScreen.tsx` | Opaque cards | Glass cards |
| 10 | Conversation detail | `screens/staff/ConversationDetailScreen.tsx` | Opaque message cards | Glass containers; readable text |
| 11 | Knowledge | `screens/staff/KnowledgeScreen.tsx` | Opaque docs + search | Glass panels; solid-enough inputs |
| 12 | Analytics | `screens/staff/AnalyticsScreen.tsx` | Opaque chart cards | Glass chart containers |
| 13 | Team | `screens/staff/TeamScreen.tsx` | Opaque list + modal | Glass list + frosted sheet |
| 14 | Settings | `screens/staff/SettingsScreen.tsx` | Opaque form card | Glass form |
| 15 | Voice shell | `screens/staff/VoiceShellScreen.tsx` | Opaque cards | Premium glass mic panel (still disabled) |
| 16 | More home | `screens/staff/MoreHomeScreen.tsx` | Opaque menu cards | Glass list items |
| 17 | Theme & locale | `screens/staff/ThemeLocaleScreen.tsx` | Opaque cards | Glass settings panels |
| 18 | Showcase | `screens/showcase/DesignSystemShowcase.tsx` | Opaque demo | Glass QA showcase |
| — | OfflineBanner | `components/feedback/OfflineBanner.tsx` | Solid warning | Keep solid (readability) |
| — | Staff tabs | `navigation/StaffTabs.tsx` | Solid bar | Floating frosted tab bar |
| — | SelectSheet | `components/overlays/SelectSheet.tsx` | Opaque modal | Frosted sheet + dim overlay |

---

## 3. Brand tokens (unchanged hex)

Royal Navy `#17263D`, Deep Slate `#30445B`, Muted Brass `#B49A66`, Alabaster `#E8E4DA`, Soft White `#F8F7F2`, Pure White `#FFFFFF`, Dark Navy `#111C2D`, Secondary `#647184`, Muted `#8993A1`, Border `#E2DED4`, Subtle `#F1EFE8`. Status: success / warning / critical / info from existing kit.

---

## 4. Implementation approach (locked)

1. Add `expo-blur` + `expo-linear-gradient` only.
2. Central `tokens/glass.ts` + `useTheme().glass`.
3. Evolve shared components; screens wrap `ScreenBackground`.
4. **Blur budget:** tab bar, headers, modals/sheets, elevated panels only. No BlurView inside FlatList rows or chat bubbles.
5. Translucent fallback when blur is weak (Android) or unavailable.

---

## 5. Performance and accessibility rules

- Avoid stacked BlurViews.
- Prefer one glass list container + separators over per-row blur.
- Primary buttons stay solid (prominence).
- Contrast: Dark Navy on light glass; Soft White on dark glass.
- If text is hard to read, raise opacity — readability wins.

---

## 6. Non-goals

- No LiveKit/SIP enablement; Voice remains UI shell.
- No Evaluation / Scorecard screens.
- No Inspect360 teal.
- No git commit or push.
