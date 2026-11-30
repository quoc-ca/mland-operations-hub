# Feature-013 UI Flow

**Date created**: 2026-11-18  
**Date updated**: 2026-11-30
**Author**: Ngô Tiến Đạt  
**Last updated by**: Phan Sơn

## Member

```text
Member design/request page
→ Consultation entry
→ Context selector
→ Context preview confirmation
→ Conversation detail
→ Send message / polling / close
→ Conversation list with unread badge
```

## Staff/Manager

```text
Operations navigation
→ Consultation inbox
→ Scoped conversation detail
→ Claim or Manager assign
→ Send reply / polling / close
→ Release or reopen
```

## Draft Figma redesign — pending user approval

Draft frames were created in the existing Mland file m5Cyk5rit6lKaX3TPprSow,
page 498:2, using existing shell, typography and surface patterns:

| Screen | Node |
|---|---:|
| Member contextual consultation desktop | 590:71 |
| Member contextual consultation mobile | 590:108 |
| Staff/Manager consultation desktop | 590:127 |

The contextual and general chatbox must have identical outer width and
responsive behavior. Opening or switching a conversation scrolls the inner
message thread to the latest message; sending restores focus to the composer
so the user can chat continuously without re-clicking; incoming SSE/polling
messages auto-scroll only when the reader is near the bottom, otherwise keeping
the reader's scroll position and showing a visible icon-only jump button using the Google Icons `arrow_downward` (↓) icon (with accessible `aria-label`/`title`).
Unverified Members can still view the consultation page, while clicking create
or send blocks initiation and displays a verification-required notification.
Required states include loading, empty, loaded, send success/failure, closed,
forbidden (`EMAIL_NOT_VERIFIED`), polling failure, new message while reading
older content, and bilingual text. The draft is not approval of API or
business-rule changes.

Each screen specifies loading, empty, validation, forbidden, not-found, stale,
rate-limited, closed, polling failure and retry states. Messages are rendered as
plain text. Vietnamese and English labels use the shared i18n mechanism; no raw
HTML is accepted from the API.

Accessibility requirements include labelled context controls, keyboard-send-safe
composer, visible focus, status announcements for new messages and a non-colour-only
indicator for unread/claimed/closed states.

The sidebar uses a stable desktop width and full-width loading skeleton, empty
state, error state and Load more control. Hidden Member conversations are not
rendered. The create modal includes a General consultation option with no design
preview. Member delete is available only for CLOSED conversations and requires a
confirmation dialog explaining that the store retains the transcript. Staff and
Manager conversation detail includes a close action within their authorization
scope.

