---
feature: Polish the website and admin screens, with a real sea background
status: review
release: "0.1"
priority: P1
component: frontend
story: ""
owner: "@Hassamra800"
created: 2026-12-08
updated: 2026-12-08
depends_on: [F004-faster-replies]
---

# Polish the website and admin screens, with a real sea background

## In plain terms

This ticket was written after the work was done, to record it.

**The website.** The old ocean picture looked fake. Now a real video of the sea at sunset moves
slowly behind the whole landing page (the first page a visitor sees). As the visitor scrolls, the
view moves down from the sunset into the water. The video repeats without a visible jump. Visitors
who have turned off motion on their device see a still picture.

**The chat box.** The close button, name labels and status messages were almost invisible. They are
now easy to read. The dashboard commit had put back the list of sources that F004 removed for
customers. It is gone again.

**The admin screens.** On phones, the closed Urdu menu covered the page, and several screens scrolled
sideways. Both are fixed. These screens still show sample data.

```mermaid
flowchart TD
    A[Visitor opens the page] --> B[Still picture of the sea]
    B --> C{Motion turned off<br/>on the device?}
    C -- yes --> D[Keep the still picture]
    C -- no --> E[Download the video once]
    E --> F[Player 1 plays]
    F --> G[Near the end, player 2 starts<br/>on the same part of the clip]
    G --> H[Swap players and repeat]
    H --> G
```

If this goes wrong, the sea stands still, stutters or jumps when it repeats, text is hard to read
over the water, or customers see document names in the chat.

## Summary

`HeroSea` in `HostPage.jsx` fetches one clip as a blob and plays it in two `<video>` elements that
take turns. The last 1.5 seconds of the clip repeat its first 1.5 seconds, so both players show the
same picture during the swap. The ticket also covers a polish pass over the landing page, chat box,
login and the 11 admin screens, and loads the admin screens only when they are opened.

## Acceptance Criteria

- [x] The sea is behind the whole landing page, and no video controls are shown.
- [x] The video repeats without a visible jump and does not stop, in Chromium.
- [x] With motion turned off, a still picture is shown and no video is downloaded.
- [x] The chat box shows no sources to customers (F004).
- [x] The landing page does not scroll sideways at 360, 390 and 1440 pixels wide.
- [x] The closed Urdu admin menu does not cover the page on phones.
- [x] `npm run build` passes.
- [ ] The video is smooth on a real phone (Android and iPhone).
- [ ] The video is smooth in Firefox.

## Technical Approach

| Problem | Cause | What was done |
|---|---|---|
| The video stalled on a phone | Likely: fetched again on each loop, and blur effects redrawn on every frame | Download once and play from memory; no blur over the video |
| The video jumped when it repeated | The camera drifts, so the sun and waves differ between the end and the start | Horizon held still; the end melts into the start over 3.5 seconds, inside the file |
| The video was too fast | The speed of the original clip | About 70% speed, with in-between frames added to keep it smooth |

**Scrolling.** The page position sets a CSS value, `--dive`, from 0 to 1. It zooms the video towards
the water and darkens it slightly.

**The footage** is [Mixkit clip 44370](https://mixkit.co/free-stock-video/flying-over-the-sea-during-sunset-44370/),
under the Mixkit Stock Video Free License, which allows commercial use. The clips in
`frontend/public/` use about 12 seconds of it, starting 11.5 seconds in. The last 1.5 seconds must
keep matching the first 1.5 if the clip is ever replaced (`SEA_OVERLAP_SECONDS`). Each clip stays under
2 MB, the file size limit in `.pre-commit-config.yaml`.

**Download sizes**

| File | Before | After |
|---|---|---|
| Main script (`npm run build`) | 967 KB | 409 KB |
| Logo | 696 KB | 42 KB |
| Background picture | 70 KB | 67 KB |
| Background video, phone | none | 2.0 MB |
| Background video, computer | none | 2.0 MB |

## Not in this ticket

Connecting the chat box (F005) or the admin screens to the server, real staff logins, and a light
theme for the admin screens. The light/dark button there was removed because it did nothing.

## Dependencies

F004, for the decision that customers do not see sources.

## Test Cases

The frontend has no automatic tests, so these were checked in Chromium with a script or by looking
at screenshots. The scripts are not in the repo.

### In the browser

- Test: play the video for 45 seconds, at desktop and phone size. Expected: it never stops.
  Result: 0 stops and 3 repeats at each size; the two players were at most 0.03 seconds apart.
- Test: compare the last frame before a repeat with the first. Expected: about the same change as
  between other frames. Result: 6.08 against a maximum of 6.03 (computer clip), 8.16 against 8.22
  (phone clip), as average brightness change per pixel.
- Test: scroll from top to bottom at 360, 390 and 1440 pixels wide. Expected: no page errors and no
  sideways scrolling. Result: passed. At 360 only the width and the first two screens were viewed.
- Test: a full chat with handover and rating. Expected: all text is readable and no sources appear.
  Result: passed, before the sea video was added.
- Test: open and close the Urdu admin menu on a phone-sized screen. Expected: it does not cover the
  page when closed. Result: passed.

### Edge Cases

- Test: motion turned off on the device. Expected: the still picture, and no video. Result: passed.
- Test: the video cannot be downloaded. Expected: the still picture stays. Not tested.
- Test: an iPhone in Low Power Mode. Expected: the still picture until the first touch. Not tested.

## Files Affected

    frontend/
      index.html, tailwind.config.js, vite.config.js
      public/hero-sea.mp4, hero-sea-phone.mp4, hero-sea.webp, logo.webp (new)
      public/ocean.webp (deleted)
      src/App.jsx, i18n.js, index.css
      src/components/ChatWidget.jsx, HostPage.jsx, HowItWorks.jsx, ModuleOrbit.jsx
      src/admin/AdminShell.jsx, StaffLogin.jsx, ui.jsx
      src/admin/screens/Analytics.jsx, ConfidenceReport.jsx, Dashboard.jsx, KnowledgeBase.jsx,
        Settings.jsx, Telephony.jsx
    docs/
      architecture/current-state.md, known-issues.md
    README.md, AGENTS.md

## Estimated Effort

M
