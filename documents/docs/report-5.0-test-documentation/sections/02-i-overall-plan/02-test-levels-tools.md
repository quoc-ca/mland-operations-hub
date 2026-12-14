### 2.2 Test Levels

- **Unit Test:** tests one backend function with mocked dependencies.
- **Integration Test:** tests APIs through the Spring stack with a test database and stubbed external services.
- **System Test:** tests complete workflows and non-functional requirements on the running application.
- **Acceptance Test:** confirms business flows with scripts written in business language.

| Type of Tests | Unit Test | Integration Test | System Test | Acceptance Test |
| --- | --- | --- | --- | --- |
| Functional Testing | ✓ | ✓ | ✓ | ✓ |
| Input Validation Testing | ✓ | ✓ | ✓ |  |
| Background Job Testing | ✓ | ✓ | ✓ |  |
| External Integration Testing |  | ✓ | ✓ |  |
| Security Testing | ✓ | ✓ | ✓ |  |
| Performance Testing |  |  | ✓ |  |
| UI Testing |  |  | ✓ | ✓ |

### 2.3 Supporting Tools

| Purpose | Tool | Vendor/In-house | Version |
| --- | --- | --- | --- |
| Unit testing | JUnit 5, Mockito, AssertJ | Open source | Managed by Spring Boot 3.4.1 |
| Integration testing | Spring Boot Test, MockMvc | VMware (Broadcom) | Spring Boot 3.4.1 |
| Frontend API-client testing | Vitest | Open source | 4.1.12 |
| Build and test execution | Maven Wrapper | Apache | Project wrapper |
| Load testing | k6 | Grafana Labs | Latest |
| Page timing | Puppeteer | Google | Latest |
| Browser timing and device emulation | Chrome DevTools | Google | Latest |
| Test case management | Microsoft Excel | Microsoft | Latest |
| Source control and defect tracking | Git, GitHub Issues | GitHub | Latest |

## 3. Test Plan

### 3.1 Test Environment

| Purpose | Tool | Provider | Version |
| --- | --- | --- | --- |
| Test server operating system | Windows | Microsoft | 10/11 |
| Backend runtime | JDK, Spring Boot | Eclipse Adoptium, VMware (Broadcom) | JDK 21, Spring Boot 3.4.1 |
| Database | MySQL Server | Oracle | 8 |
| Authentication | Firebase Authentication | Google | Cloud service |
| Frontend | React, Vite | Open source | React 19.3.1, Vite 7.3.7 |
| Web browser | Google Chrome | Google | Latest |
| Payment | VNPay sandbox, payment simulator | VNPay, in-house | Sandbox |
| Shipping | GHTK API, GHTK simulator | GHTK, in-house | Test environment |
| Email | Local SMTP test server | In-house | Test environment |
| Load test machine | Intel Core i7-12650H, 16 GB RAM | Intel | Windows 11 |
| IDE | IntelliJ IDEA, Visual Studio Code | JetBrains, Microsoft | Latest |

### 3.2 Test Milestones

| Milestone Task | Start Date | End Date |
| --- | --- | --- |
| Unit Testing | 20/11/2026 | 14/12/2026 |
| Integration Testing | 09/11/2026 | 14/12/2026 |
| System Testing – Round 1 | 03/11/2026 | 26/11/2026 |
| System Testing – Rounds 2 and 3 | 14/12/2026 | 14/12/2026 |
| Acceptance Testing | 25/11/2026 | 11/12/2026 |
