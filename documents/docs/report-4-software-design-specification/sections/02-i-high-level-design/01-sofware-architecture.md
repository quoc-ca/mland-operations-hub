## 1. Software Architecture

{{r4-software-rchitecture width=100% align=center}}

The system uses a three-tier architecture: a React single-page application, a Spring Boot application and a MySQL database. The Application Tier is a modular monolith: one deployable application divided into 18 business modules. Modules call each other through facades, and external services are reached only through integration adapters.

### Architecture component descriptions

::: {.docx-table width="100%" columns="8%,27%,65%" repeat-header="false"}

|No|Component|Description|
|---|---|---|
|**Client Tier**|||
|01|shared/api|HTTP client that calls the backend REST API with JSON. It attaches the Firebase ID token of the signed-in user as a Bearer token and reads errors in one format.|
|02|features|Screens grouped by business module, such as product management, retail order, ring design, design review and consultation chat. The workshop, workshop operations and workshop settlement screens are kept in separate folders beside `features`.|
|03|app|Application shell: the React Router route table, the page layouts, and the session and role guards that decide which screens each role can open.|
|04|shared/ui|Reusable interface components: top bar, operations sidebar, paginator, common controls and messages.|
|05|shared/i18n|Vietnamese and English interface texts, and number, money and date formatting.|
|06|shared/payment|Keeps and recovers the payment state when the customer returns from the VNPay payment page.|
|07|shared/auth|Sign-in and session handling with the Firebase JS SDK. It resolves the role and the home page of the user.|
|**Application Tier**|||
|01|Security Filter Chain|Checks every request before it reaches a controller: allowed origins, correlation ID, Firebase ID token, then the status and role of the Mland account. Only listed public endpoints skip the token check, including the VNPay and GHTK callbacks, which are verified by signature or secret.|
|02|Controller Layer|REST controllers under `/api` that receive requests, validate the request DTOs and delegate to the service layer. Consultation chat and ring model editing also send live updates through server-sent events (SSE).|
|03|Service Layer|Business rules, permission checks and transactions of each module. A facade is the interface that a module offers to other modules.|
|04|Repository Layer|Spring Data JPA repositories (`dao`) that read and write the tables of the module. The Manager dashboard reads its summaries through JDBC queries.|
|05|Entity Layer|JPA entities that map Java objects to MySQL tables.|
|06|Domain Events|Events published after a business transaction, such as a confirmed ticket, finalized attendance or an account invitation. Spring Modulith stores each event until the receiving module has handled it.|
|07|Scheduled Jobs|Background jobs that expire unpaid holds and orders, check pending VNPay payments, start workshop sessions, send queued emails, update GHTK shipments and delete expired data.|
|08|Integration Adapters|Classes that isolate the VNPay, GHTK, Cloudinary, Gemini and SMTP connections. A change of provider affects only its adapter.|
|09|Common & Configuration|Code shared by all modules: security, scheduling and time zone configuration, the correlation ID filter, the common error response, and shared contracts between modules.|
|**Business Modules**|||
|01|Account|Accounts, profiles, addresses, roles, branch assignments and internal account invitations.|
|02|Product|Products, categories, size variants, prices, images, branch stock and Excel import.|
|03|Ready-ring Sales|Shopping cart, checkout, retail orders, cancellation, refunds and delivery by branch Staff or GHTK.|
|04|Fulfilment|Preparation of pickup orders, customer pickup and cash handover at the counter.|
|05|Workshop Booking|Booking cart, seat holds, deposits, booking groups and QR tickets.|
|06|Workshop Operations|Branches, packages, add-ons, sessions, Staff assignment, check-in and attendance.|
|07|Workshop Settlement|Ticket bills, balance payments, session changes, cancellations and workshop refunds.|
|08|Payment Integration|VNPay payment links, result verification and status queries for all modules that collect money.|
|09|Design Review|Custom design requests, their review by Staff and Managers, and Basic AI Support.|
|10|Custom Manufacturing|Custom orders: quote, approval, payment, production, pickup and delivery.|
|11|Ring Design|2D and 3D ring configurator, saved designs, difficulty policy and suggested ring models.|
|12|Personalization|Product suggestions based on the products a Member has viewed.|
|13|Loyalty & Promotion|Vouchers, automatic discounts, loyalty points and the point policy.|
|14|Review|Product and workshop reviews, replies and moderation.|
|15|Consultation Chat|Conversations between Members and the Staff or Managers who claim them.|
|16|Notification|Email templates, the email queue, delivery attempts and delivery status.|
|17|Homepage Banners|Draft and published banners of the home page.|
|18|Reporting|Revenue, trend and best-seller figures of the Manager dashboard.|
|**Data Tier**|||
|01|MySQL 8|One relational database for all modules, accessed through Spring Data JPA / Hibernate and JDBC. Flyway migrations manage the schema versions.|
|**External Services**|||
|01|Firebase Authentication|Identity provider. The browser signs the user in and receives an ID token. The backend verifies the token with the Firebase Admin SDK.|
|02|VNPay|Payment gateway for workshop deposits, ticket balances, retail orders and custom orders. The backend creates the payment URL and checks the status with QueryDR. VNPay sends the signed result (IPN) to the backend.|
|03|GHTK|Delivery provider for retail orders outside the inner-city wards of a branch. The backend requests the fee and creates the shipment. GHTK reports status changes through a webhook.|
|04|Cloudinary|Stores product, package, ring design, design request, review, banner, chat and refund receipt images.|
|05|Google Gemini|AI API that answers Basic AI Support questions from public information. It does not analyze images or make business decisions.|
|06|SMTP Mail Gateway|Sends account invitations, booking confirmations with QR tickets and other business emails. Firebase sends the email verification and password reset emails.|

:::
