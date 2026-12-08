# Implementation Design Approval: Homepage Banner Studio (016)

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

## Approval status

**Status**: `APPROVED FOR IMPLEMENTATION`

## Approved revision and scope

- **Design revision** (SHA-256 prefixes):
  - `ppswbs-spec/features/016-homepage-banner-studio/spec.md` (`db68c87f2018e3b4`)
  - `ppswbs-spec/features/016-homepage-banner-studio/plan.md` (`9ef68fdb09c481f8`)
  - `ppswbs-spec/features/016-homepage-banner-studio/data-model.md` (`522ff0cd7f5df68a`)
  - `ppswbs-spec/features/016-homepage-banner-studio/contracts/homepage-banner-studio.openapi.yaml` (`92cb23a9013f3560`)
  - `ppswbs-spec/features/016-homepage-banner-studio/design/architecture.md` (`842541691ece4bb0`)
  - `ppswbs-spec/features/016-homepage-banner-studio/design/workflows.md` (`2efc91315ccd2273`)
  - `ppswbs-spec/features/016-homepage-banner-studio/design/ui-flow.md` (`9429e4b7727af358`)
- **Approved implementation scope**: Full Feature-016 delivery (`US1`, `US2`, `US3`, `FR-001`–`FR-012`, `WF-01`–`WF-06`, tasks `T001`–`T026`, migration `V217__homepage_banner_studio.sql`), including extending `SharedMediaFacade.upload(...)` (non-transactional UUID `commandId` prior to `attachOwned`) on `002`, read-only `CatalogueSalesFacade.listPublishedProducts()` (`002`) and `WorkshopOperationsFacade.listPublishedPackages()` (`003.2`), public `IdentityGateFilter` + `SecurityConfiguration` allowlisting, 7-day HTTP image cache headers on published media, and explicit Constitution §III 24-hour `localStorage` TTL cache exception.
- **Approval date**: `2026-12-08`
- **Tech Lead**: **Phan Sơn**
- **Source of approval**: Explicit Tech Lead confirmation by Phan Sơn in the specification/design review session on `2026-12-08`.

## Decisions approved

| Decision | Approved value | Evidence/source | Affected artifact revision |
| --- | --- | --- | --- |
| Media upload & Draft ownership | Extend `SharedMediaFacade.upload(...)` (`002`, non-transactional UUID `Idempotency-Key`) + immediate transactional `attachOwned("homepagebanners", "DRAFT")` under canonical MySQL `accountId` `draftOwnerId` | [research.md](research.md#d-01-storage--media-lifecycle-integration), [architecture.md](design/architecture.md) | `9ef68fdb09c481f8` / `842541691ece4bb0` |
| Public media delivery & Security filters | Allowlist `GET /api/v1/homepage-banners/**` in BOTH `SecurityConfiguration` and `IdentityGateFilter.isPublicRoute`; `Cache-Control: public, max-age=604800` on published media, `no-store` on Draft previews | [research.md](research.md#d-02-public-media-streaming--browser-cache-compatibility), [tasks.md](tasks.md) (`T008`, `T018`) | `db68c87f2018e3b4` |
| CTA allowlist & stale-CTA protection | Add `CatalogueSalesFacade.listPublishedProducts()` (`002`) & `WorkshopOperationsFacade.listPublishedPackages()` (`003.2`); omit stale product/package CTAs at public runtime and surface `staleWarnings` in Studio; fixed site button theme | [spec.md](spec.md) (`FR-005`, `FR-009`), [research.md](research.md#d-05-cta-allowlist--stale-target-resolution) | `db68c87f2018e3b4` / `92cb23a9013f3560` |
| Homepage splash, 24h TTL & fallback | Full-screen `≤ 5s` splash on `/` awaiting API + Slide #1 preload (progressive render if payload `< 5s` and image slow; 3 static slides on API error/timeout/no publication/`404`); `24h` TTL through normal `F5` reloads; `?refreshBanner=1` & `404` invalidation | [spec.md](spec.md) (`FR-010`, `FR-011`) | `db68c87f2018e3b4` |
| Two-layer grid & responsive overrides | `1..8 × 1..8` contiguous disjoint regions, optional blocks (`fontSizePx` `12..72`, `#RRGGBB`, `align`), `SHARED` mobile scaling vs `PER_DEVICE` `deviceStyleOverrides`, breakpoints `≤ 767` / `768–1023` / `≥ 1024`, Phone `min-height: 80vh` | [data-model.md](data-model.md), [homepage-banner-studio.openapi.yaml](contracts/homepage-banner-studio.openapi.yaml) | `522ff0cd7f5df68a` / `92cb23a9013f3560` |

## Exclusions and remaining blockers

- **Out of scope / deferred (explicitly excluded)**: Ring Size Guide (`/size-guide/bang-size.jpg`), Auth split banner (`/og-image.png`), social share metadata (`og:image` / `twitter:image`), and brand logos (`/brand-logo.png`, `/icon-192.png`).
- **Pre-coding DB number check**: Implementation engineer must confirm latest `flyway_schema_history` version on the target baseline before finalizing `V217__homepage_banner_studio.sql`.
