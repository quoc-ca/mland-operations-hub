# II. Implementation & Schedule

## 1. Test Data

Unit tests use mocked repositories and need no stored data. Integration tests seed their own data in a separate MySQL test database. System and acceptance tests need the accounts and data below.

### 1.1 Minimum Test Account

| Username | Role | Password | Account Status | Purpose |
| --- | --- | --- | --- | --- |
| Guest (no account) | Guest | — | — | Public pages, guest booking, sign-in prompts on protected actions |
| Member test account | Member | Test password | ACTIVE, email verified | Booking, retail checkout, ring design, design requests, reviews, chat, vouchers |
| Second Member test account | Member | Test password | ACTIVE, email verified | Ownership isolation: one Member cannot open another Member's data |
| Unverified Member test account | Member | Test password | ACTIVE, email not verified | Cart, booking and payment are refused with EMAIL_NOT_VERIFIED |
| Staff test account (branch A) | Staff | Test password | ACTIVE | Session operations, check-in, folio collection, packing and delivery at the assigned branch |
| Staff test account (branch B) | Staff | Test password | ACTIVE | Location scope: resources of another branch are denied |
| Pending Staff test account | Staff | Test password | PENDING | Activation at the first verified sign-in |
| Manager test account | Manager | Test password | ACTIVE | Product publication, promotions, quote approval, refunds, executive dashboard |
| Suspended Manager test account | Manager | Test password | SUSPENDED | Access is blocked with ACCOUNT_SUSPENDED; refund and delivery zone actions are denied |
| Admin test account | Admin | Test password | ACTIVE | Internal account administration, ring difficulty policy, notification templates; business records cannot be changed |

### 1.2 Minimum Domain Data

| Entity | Count | Required State | Purpose |
| --- | --- | --- | --- |
| Workshop location (branch) | 2 | Active; one Staff account assigned to each | Location scope, multi-branch pickup and inner-city delivery |
| Product | 1 | Published; in stock at both branches | Catalogue, cart, checkout, pickup and delivery |
| Workshop package | 1 | Published, with open sessions | Booking, ring design and recommendation |
| Booking group | 1 | Confirmed; 200,000 VND deposit paid via VNPay sandbox | Folio collection and finalization |
| Workshop ticket | 3 | Confirmed: one with change allowance, one without, one within 24 hours of its session | Ticket session change and change-request queue |
| Completed ticket or order | 2 | Completed, one for a Guest and one for a Member | Review creation and moderation |
| Email template | 1 | Active booking confirmation template | Notification delivery |
| Notification request | 4 | SENT, FAILED, PENDING and UNKNOWN_OUTCOME | Delivery operations |
| Retail and workshop transactions | 1 set per branch | Paid, in the assigned branches of the Manager | Executive dashboard figures |

## 2. Test Cases

| Test level | Document | Content |
| --- | --- | --- |
| Unit Test | Report-5.1_Unit Test.xlsx | 119 functions, 571 test cases (219 normal, 234 abnormal, 118 boundary) |
| Integration Test | Report-5.2_Integration Test.xlsx | 22 modules, 334 test cases |
| System Test – Functional | Report-5.3_System Test_FRs.xlsx | 19 workflows, 141 test cases |
| System Test – Non-functional | Report-5.4_System Test_NFRs.xlsx | 30 security and 15 performance test cases |
| Acceptance Test | Report-5.5_Acceptance Test Scripts.xlsx | 14 acceptance scripts, 7 exploratory sessions |

## 3. Test Reports

### 3.1 Summary Table

| Round | Metrics | UT | IT | ST | AT | Total | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Round #1 | Total | 571 | 244 | 143 | 14 | 972 | ST: 98 functional and 45 non-functional test cases |
|  | Passed | 571 | 241 | 139 | 14 | 965 |  |
|  | Failed | 0 | 3 | 4 | 0 | 7 |  |
| Round #2 | Total | - | 109 | 39 | - | 148 | ST: 4 test cases Pending, executed in Round #3 |
|  | Passed | - | 100 | 31 | - | 131 |  |
|  | Failed | - | 9 | 4 | - | 13 |  |
| Round #3 | Total | - | 9 | 42 | - | 51 |  |
|  | Passed | - | 9 | 42 | - | 51 |  |
|  | Failed | - | 0 | 0 | - | 0 |  |
| Final | Total | 571 | 334 | 186 | 14 | 1,105 | ST: 141 functional and 45 non-functional test cases |
|  | Passed | 571 | 334 | 186 | 14 | 1,105 |  |
|  | Failed | 0 | 0 | 0 | 0 | 0 |  |

### 3.2 Test Levels' Defects

| Metric | Review | UT | IT | ST | AT | Total | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Total Defects | 20 | 0 | 10 | 9 | 1 | 40 | Review: comments from committee reviews on 12/10/2026 and 01/12/2026; test defects fixed and re-tested as Passed |
| Open Defects (Critical) | - | 0 | 0 | 0 | 0 | 0 |  |
| Open Defects (Major) | - | 0 | 0 | 0 | 0 | 0 |  |

### 3.3 Work Product's Defects

| Product | Review | UT | IT | ST | AT | Total | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Software Package | 2 | 0 | 10 | 9 | 1 | 22 | Review 2 (01/12/2026): 2 |
| Report 1 (Introduction) | 5 | - | - | - | - | 5 | Review 1 (12/10/2026): 2; Review 2 (01/12/2026): 3 |
| Report 2 (Project Management Plan) | 1 | - | - | - | - | 1 | Review 2 (01/12/2026): 1 |
| Report 3 (Software Requirement Specification) | 8 | - | - | - | - | 8 | Review 1 (12/10/2026): 4; Review 2 (01/12/2026): 4 |
| Report 4 (Software Design Specification) | 4 | - | - | - | - | 4 | Review 1 (12/10/2026): 3; Review 2 (01/12/2026): 1 |
