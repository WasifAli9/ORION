# ORION — Web to Mobile Feature Mapping

**Date:** 13 December 2026  
**App:** `Mobile/` (single Expo app — guest chat + staff admin)  
**Statuses:** Not Started → In Progress → Implemented → Functionally Tested → Design Verified → Blocked → Not Applicable

| ORION Web Feature | Web Route / Channel | User Role | Mobile Screen | API / Backend | Status | Notes |
|---|---|---|---|---|---|---|
| Landing marketing | `/` | public | About (thin) | — | Implemented | Chat-first; thin About, not full landing |
| Web chat widget | `/` + widget | public | Guest Chat | `WS /ws/chat` | Implemented | Full send/receive/partial/escalate |
| Instant greeting | chat | public | Guest Chat | WS path | Implemented | Same backend behaviour |
| Talk to human | chat | public | Guest Chat | WS `human_request` | Implemented | |
| Callback after wait | chat | public | Guest Chat | WS `callback` | Implemented | API wired in `chatSocket`; UI can call `requestCallback` |
| Locale EN/UR | portal | public/staff | Theme & Locale | local | Implemented | RTL flag for Urdu |
| Theme light/dark | portal | public/staff | Theme & Locale | local | Implemented | Persist preference |
| Staff login | `/login` | staff | Login | `POST /api/staff/login` | Implemented | SecureStore token |
| Bad password | `/login` | staff | Login | login 401 | Implemented | Error message on screen |
| Dashboard | `/admin` | operator, admin | Dashboard | `GET /api/metrics` | Implemented | Real metrics only |
| Escalations list | `/admin/escalations` | operator, admin | Escalations | `GET /api/escalations` | Implemented | SelectSheet filters |
| Accept case | escalations | operator, admin | Escalation detail | `POST .../accept` | Implemented | |
| Resolve / attempts | escalations | owner | Escalation detail | resolve / attempts | Implemented | |
| Operator live chat | `/admin/live` | operator, admin | Live Chat | `WS /ws/operator` | Implemented | |
| Live Sessions | `/admin/sessions` | operator, admin | Sessions | `GET /api/sessions/active` | Implemented | |
| Conversations | `/admin/logs` | operator, admin | Conversations | `GET /api/conversations` | Implemented | |
| Conversation detail | logs drawer | operator, admin | Conversation Detail | `GET /api/conversations/{id}` | Implemented | Sources when present |
| Telephony | `/admin/telephony` | operator, admin | Voice Shell | — | Implemented | **UI shell only** — disabled |
| Knowledge list | `/admin/knowledge` | administrator | Knowledge | `GET /api/documents` | Implemented | |
| Upload document | knowledge | administrator | Knowledge upload | `POST /api/documents` | Implemented | Expo document picker |
| Inject / Pause | knowledge | administrator | Knowledge actions | inject / pause | Implemented | |
| Knowledge search | knowledge | administrator | Knowledge search | `GET /api/knowledge/search` | Implemented | |
| Analytics | `/admin/analytics` | administrator | Analytics | `GET /api/metrics` | Implemented | Mobile bar chart |
| Team list/CRUD | `/admin/team` | administrator | Team | `/api/staff` CRUD | Implemented | |
| Settings | `/admin/settings` | administrator | Settings | `GET/POST /api/settings` | Implemented | |
| Evaluation console | `/admin/evaluation` | administrator | — | **no REST API found** | Not Applicable | Desktop / sample UI; no mobile API |
| Scorecards | `/admin/scorecards` | administrator | — | **no REST API found** | Not Applicable | Same |
| Confidence report | `/admin/confidence` | administrator | — | **no REST API found** | Not Applicable | Same |
| LiveKit / SIP call | telephony sample | — | Voice Shell | **not in backend** | Blocked | Coming-soon UI only |
| Selenium E2E | docs/testing | — | — | — | Not Applicable | Web-only automation |
| ModuleOrbit / landing demos | `/` sections | public | — | — | Not Applicable | Marketing, not product mobile |

## Role matrix (from `frontend/src/admin/nav.js`)

| Area | operator | administrator |
|---|---|---|
| Dashboard, Escalations, Live, Sessions, Logs, Telephony shell | yes | yes |
| Knowledge, Analytics, Team, Settings | no | yes |
| Evaluation / Scorecards / Confidence | no (web) | web only — N/A mobile API |

## Guest vs staff entry

- **Default:** Guest Chat (chat-first).
- **Staff:** Login from Guest → Staff tabs after `POST /api/staff/login`.
- **Logout:** Clear SecureStore → Guest Chat.
