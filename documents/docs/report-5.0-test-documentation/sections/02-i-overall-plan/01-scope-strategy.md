## 1. Scope of Testing

Testing covers the web application of the Personalized Product Sales and Workshop Booking System: backend services, REST APIs, web screens and integrations with external services.

**Features to be tested**

| No | Feature | Functions tested |
| --- | --- | --- |
| 1 | Account Management | Sign-in, identity gate, profile, address book, internal account administration |
| 2 | Product Management | Product creation, price review, publication, Excel import, categories, public catalogue |
| 3 | Workshop Booking | Group booking, VNPay deposit, ticket recipient, late payment, guest lookup |
| 4 | Workshop Operations | Sessions, slots, package availability, staff assignment, check-in, capacity hold |
| 5 | Workshop Settlement and Changes | Folio collection, refund queue, ticket session change, cancellation |
| 6 | AI Chatbox Analysis and Suggestion | AI support, custom design request, human review, price proposal, custom order payment |
| 7 | Loyalty and Promotion | Promotion programmes, vouchers, points policy, benefits at checkout and booking |
| 8 | Notification Management | Notification outbox, mail worker, templates, delivery operations |
| 9 | Retail Order and Fulfillment | Cart, checkout, stock holds, VNPay payment, GHTK shipment, store pickup, shop delivery, refunds |
| 10 | Manager Dashboard | Executive revenue report, trends, top sellers, waiting counts |
| 11 | Review Management | Review creation, eligibility, moderation, manager reply |
| 12 | Workshop Ring Design Configuration | 2D and 3D ring design, design save, evaluation, attachment to a booking |
| 13 | Staff Consultation Chat | Conversations, messages with images, claim and assignment |
| 14 | Ring Difficulty Configuration | Preview and publication of the ring difficulty policy |
| 15 | Personalized Recommendations | Privacy setting, product views, interests, recommendations |
| 16 | Navigation | Role-based routes and menus |

Non-functional requirements tested are security and performance.

**Features not to be tested**

- OTA connectivity, which is out of the project scope.

**Test stages**

| Level | In charge | Inputs | Time | Focus | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| Unit Test | SonPNT, QuocHH, KhuongDT, ThinhBT, DatNT | Backend service classes; function list with conditions and expected results | 20/11/2026 – 14/12/2026 | Business rules, validation, state changes and calculations of 119 functions | All test cases passed |
| Integration Test | SonPNT, QuocHH, KhuongDT, ThinhBT, DatNT | REST APIs, MySQL test database, stubbed external services | 09/11/2026 – 14/12/2026 | Data flow between controllers, security, services, database and adapters in 22 modules | All test cases passed in the last executed round |
| System Test | SonPNT, QuocHH, KhuongDT, ThinhBT, DatNT | Running web application, test accounts, payment sandbox or simulator | 03/11/2026 – 14/12/2026 | 19 business workflows; 30 security and 15 performance test cases | All test cases passed; all performance targets met |
| Acceptance Test | DatNT, business users | Acceptance scripts in business language | 25/11/2026 – 11/12/2026 | Business flows of each feature; exploratory sessions | All scripts passed; no open Critical or Major defect |

**Constraints and assumptions**

1. Tests run on a local environment; some performance test cases also run on staging.
2. VNPay runs in sandbox or through a payment simulator; local system tests use a GHTK simulator.
3. Integration tests use a separate MySQL test database; sign-in tokens and the AI provider are stubbed.
4. System test steps that cannot be triggered in the browser, such as time limits, are checked by automated tests.

## 2. Test Strategy

Each feature is tested at unit, integration, system and acceptance levels. Failed test cases are fixed and re-tested in the next round.

### 2.1 Testing Types

| No | Test type | Objective | Technique | Completion criteria |
| --- | --- | --- | --- | --- |
| 1 | Functional Testing | Verify that each function and business workflow meets its requirement. | White-box unit tests with normal, abnormal and boundary inputs; API tests; end-to-end workflows in Chrome. | All test cases passed. |
| 2 | Input Validation Testing | Verify that invalid input is rejected with the correct error. | Equivalence partitioning and boundary values on service inputs, API payloads and web forms. | Each invalid input returns the expected error; no data is changed. |
| 3 | Background Job Testing | Verify scheduled and asynchronous jobs. | Tests of the mail worker, failed delivery retry, expired booking release and GHTK status update job. | Jobs run on schedule, process the expected records and continue after a single error. |
| 4 | External Integration Testing | Verify exchanges with VNPay, GHTK and email. | Stubbed services in integration tests; VNPay sandbox or simulator and GHTK simulator in system tests. | Callbacks are verified; no duplicate payment or shipment is created. |
| 5 | Security Testing | Verify authentication, authorization, data isolation and input protection. | Role-based negative tests through UI and API; signature, secret, idempotency and rate-limit checks. | All security test cases passed. |
| 6 | Performance Testing | Verify response time, load handling and wait limits. | k6 load test, Puppeteer timing, browser DevTools, JUnit timing. | All targets met, for example p95 under 2 s with 100 concurrent users. |
| 7 | UI Testing | Verify that screens display and respond correctly on desktop and mobile. | Browser tests on Chrome; device emulation at 360 px and 375 px. | Screens display correctly and fit mobile widths without horizontal scrolling. |
