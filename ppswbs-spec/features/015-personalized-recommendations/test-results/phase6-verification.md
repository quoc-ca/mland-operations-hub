# Phase 6 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T024–T031 (frontend) |
| Environment | Windows, Node via PowerShell (`npx vitest` from Git Bash loads Vitest twice because of the drive-letter case and fails before any test runs) |
| Run at | 2026-12-01, run by Claude for thinh |
| Owners | T027 file of Khương, T028–T029 files of Sơn, T030 file of Quốc edited with thinh's go-ahead (approval.md records their agreement); please ask them to review before commit |

## Changes

| File | Task | Content |
| --- | --- | --- |
| `features/personalization/{index.js, infrastructure/personalizationApi.js, application/usePersonalizationApi.js, messages.js}` | T024 | Five contract calls, none with a member ID, all with `suppressAccessDenied` (a 403 never routes the Member away; existing option of `shared/api/http.js`, so `shared/` is unchanged and FE-DESIGN-0006 does not block); vi/en copy from ui-flow |
| `personalization/ui/RecommendationStrip.jsx` + css | T025 | Heading "Dành cho bạn"; 4-card skeleton while loading; hidden on empty or any error, no message; reload on `RETAIL_CART_CHANGED`, no auto-retry; one `PublicProductGrid standalone` with a reason line per product via `caption` (see Open item) |
| `retail-order/ui/cart/MemberCartPage.jsx`, `retail-order/ui/orders/MemberOrdersPage.jsx` | T026 | Strip under the main content inside `RequireSession` (cart: also when empty) |
| `personalization/application/useRecordProductView.js`; `product-management/ui/public/PublicProductDetailPage.jsx` | T027 | One POST per loaded product ID per page lifetime, MEMBER only (`useRole`), failures ignored |
| `personalization/ui/PrivacySettingsSection.jsx` + css; `accountmanagement/components/ProfilePage.tsx` | T028 | After the address book, `profile.role === 'MEMBER'` only. `role="switch"` + `aria-checked`; ON only when state is ON; disabled while saving; failure puts it back with a message; load error with "Thử lại"; delete asks for confirmation (states only viewing history goes, orders and cart stay — US3 scenario 4), then "Đã xóa lịch sử xem hàng"; failure keeps the button |
| `personalization/application/signInMarker.js`; `accountmanagement/components/AuthPage.tsx` | T029 | `markInteractiveSignIn()` right before the post-sign-in `navigate` in the Google redirect branch, the email sign-in/register branch and the bootstrap retry; sessionStorage flag only, removed when read |
| `personalization/ui/PersonalizationPrompt.jsx` + css, `ui/PersonalizationPromptRoute.jsx`; `app/router.jsx` | T030 | Mounted once by a layout route above "/" and AppLayout (first version in AppLayout missed the home page; `AppLayout.jsx` reverted). Shows when marker + signed in + MEMBER + `NOT_ANSWERED`; "Bật" → ON, "Không, cảm ơn" → OFF, × / Esc → nothing saved; never navigates; save error keeps it open; `role="dialog"`, `aria-modal`, labelled/described, focus on "Bật", Tab kept inside, focus returned on close; works under StrictMode |
| `accountmanagement/tests/{googleAndReauth,verifiedEmailGate}.test.tsx`, `product-management/tests/{branches,screens}.test.jsx` | T027/T028 | One `vi.mock('../../personalization')` each, expectations unchanged: Profile tests render without `AuthProvider` (the Privacy section needs it); the cart hand-off tests read "the first POST", which would now be the view POST of a signed-in Member. Both behaviours are tested in `personalization.test.jsx` |

## Results

| Command (PowerShell) | Result |
| --- | --- |
| `npx vitest run src/features/personalization` | 1 file, 34 tests passed (before the confirmation text change; re-run in the full suite below) |
| `npx vitest run src/features/personalization src/features/retail-order src/features/product-management src/features/accountmanagement src/app` | first run 13 failed (the two causes above); after the test mocks: 45 files, 483 tests passed |
| `npm.cmd run build` | built in 12.25 s, no error |
| `npx vitest run` (full suite, while a Maven build ran in parallel) | 1569 tests: 1559 passed, 10 failed with "Test timed out in 5000ms" or follow-on failures in 7 files outside 015 |
| Re-run of those 7 files alone | 7 files, 140 tests passed |

## Open item: reason line needs a change in FE-02 `PublicProductGrid` (owner Khương)

`PublicProductGrid` has no way to add text to a card. Rendering one grid per product was rejected: each grid loads
the promotion programmes and wallet again (about 16 requests per strip). Editing the FE-02 file was not done
without Khương's agreement. The strip already passes `caption`; until the patch below is applied, the strip shows the
products without reason lines (FR-004 not met in the real app; Vitest covers the strip with a stand-in grid).

```diff
--- a/ppswbs_frontend/src/features/product-management/ui/public/PublicProductGrid.jsx
+++ b/ppswbs_frontend/src/features/product-management/ui/public/PublicProductGrid.jsx
@@ comment of PublicProductGrid
  *                   a link to the whole catalogue
+ * @param caption    optional (product) => text shown under the name of each card (015 "For you" reason line)
  */
-export function PublicProductGrid({ products, standalone = false }) {
+export function PublicProductGrid({ products, standalone = false, caption }) {
@@
-  const cards = products.map(product => <PublicProductCard key={product.id} product={product} programs={programs} onAdded={setAdded} />);
+  const cards = products.map(product => <PublicProductCard key={product.id} product={product} programs={programs} onAdded={setAdded} caption={caption?.(product)} />);
@@
-export function PublicProductCard({ product, programs, onAdded }) {
+export function PublicProductCard({ product, programs, onAdded, caption }) {
@@
         <strong>{product.name}</strong>
+        {caption && <span className="product-card-caption">{caption}</span>}
```

Without `caption` the grid renders exactly as before (002 pages and the home page are unchanged). The style of
`.product-card-caption` is in 015's `recommendation-strip.css`.

## Not covered

- No manual run in a browser (Firebase sign-in needed); see the checklist in `phase7-verification.md`.
- Visual layout at 375 px / 1440 px not checked (no Figma for 015).

## Local run fixes (2026-12-01, after the first browser check by thinh)

| Finding in the browser | Cause | Fix |
| --- | --- | --- |
| Privacy section stayed on the loading skeleton | `alive` ref was set false by the StrictMode unmount and never set back on the second mount, so every answer was ignored (Vitest ran without StrictMode) | Ref set true on every mount; StrictMode test added |
| Prompt did not show after sign-in | The marker was removed before the answer arrived; a prompt replaced in the meantime lost it | Marker removed only by a mounted prompt once the answer is known (or the load failed); tests for StrictMode and a replaced layout added |
| Heading | thinh asked for the shop-style wording | "Có thể bạn cũng thích" / "You may also like" |
| Reason line missing | FE-02 caption patch above not applied | Applied on thinh's instruction (5 lines added, 3 changed in `PublicProductGrid.jsx`); Khương to review before commit |
| Strip on "Đơn của tôi" | thinh decided the strip belongs on the cart page only | `MemberOrdersPage.jsx` reverted to its committed version; spec (FR-001, US1-2), plan, T026 and the QA handoff updated |

`npx vitest run src/features/personalization src/features/product-management`: 260 tests, 259 passed, 1 timeout in
`convergence30.test.jsx` (other feature) under load; that file alone: 15/15 passed.
`npx vitest run src/features/personalization src/features/retail-order` (after the order page change): 117/117 passed.

Second browser check by thinh:

| Finding in the browser | Cause | Fix |
| --- | --- | --- |
| Reason wording read as if the shown ring was the one bought | The label named another product without saying "same kind" | "Cùng loại với {tên} bạn đã mua / trong giỏ của bạn / bạn đã xem" (en "Similar to {name} you bought / in your cart / you viewed"); FR-004, ui-flow, quickstart, handoff updated |
| Viewed category never appeared next to a purchased one | `select` filled the top category first (FR-010 as written); one purchase (5) beats three views (3) and the category had ≥ 8 products | Categories take turns, one product per round, at most 8 categories read; FR-010 and research R updated; `InterestScorerTest` adapted and a test for this case added |
| No prompt (and no view recording) right after registering a new Member (account #10) | `shared/auth/useRole` reads the profile when Firebase reports the session, before the account is bootstrapped; the call fails and is not repeated until reload, so the role stays unknown | Prompt and view hook no longer wait for the role: an unknown role still calls and the server answers 403 for a non-Member (marker dropped / ignored); a known non-Member role still never calls. `shared/` unchanged (root cause reported to its owner) |

After these two changes: backend 015 set (14 classes) 123/123 passed with the test DB env (Modulith 8/8 in the run before);
`npx vitest run src/features/personalization` 37/37 passed. Backend restarted for the local check.
After the registration fix: `npx vitest run src/features/personalization src/features/product-management/tests/branches.test.jsx` 54/54 passed.
Third browser check: still no prompt for account #10 after the fix above. Cause: the home page "/" (where a Member lands) is a sibling of AppLayout in `app/router.jsx`, so the prompt mounted in AppLayout was never on screen there (also for thinh's own sign-ins). Fix: `PersonalizationPromptRoute` (Outlet + prompt) wraps "/" and AppLayout in the router; the AppLayout edit was reverted, so `AppLayout.jsx` has no 015 change. Test added (prompt over "/"). `npx vitest run src/features/personalization src/features/accountmanagement src/features/landing src/app`: 13 files, 213 passed; then personalization alone 41/41; `npm.cmd run build` OK.
