## 1. Context Diagram

The Personalized Product Sales and Workshop Booking System is an operations platform for a ring atelier. It covers public discovery, workshop booking and settlement, ring design, custom design requests, retail sales with store pickup or home delivery, and shop-side fulfilment. It is not a warehouse-management, ERP or accounting system.

The platform interacts with two groups of roles. The primary roles use the platform directly: Guest, Member, Staff, Manager and Admin. The secondary (supporting) roles are external services the platform calls: Mail Gateway (SMTP), SSO Provider (Firebase Authentication), Cloud Storage Service (Cloudinary), Payment Gateway (VNPay), Delivery Provider (GHTK) and AI API (Gemini). These services support the platform but never decide a business outcome.

{{r3-context-diagram width=100% align=center}}

The table below states what each role means and how it interacts with the platform.

::: {.docx-table width="100%" columns="25%,15%,60%" repeat-header="false"}

| Actor | Type | Meaning and activity with the platform |
| --- | --- | --- |
| Guest | Primary | A visitor without an account. Browses products, workshops, promotions and reviews, books and pays a workshop, and registers to become a Member. |
| Member | Primary | A signed-in customer. Buys ready-made rings, books workshops with benefits, designs rings, sends custom design requests, pays quotes, uses vouchers and points, writes reviews and chats with the shop. |
| Staff | Primary | A branch employee. Prepares products and stock, checks in workshop participants, collects payments, prepares and hands over orders, reviews design requests and answers chats for the assigned branch. |
| Manager | Primary | The store operations manager. Sets up workshops, approves products, prices and quotes, manages promotions, records refunds, moderates reviews and views the dashboard. |
| Admin | Primary | The system administrator. Creates and manages Staff and Manager accounts, assigns roles and branches, and maintains the ring-difficulty policy and email templates. |
| Mail Gateway (SMTP) | Secondary | Receives email requests from the platform and delivers invitations, booking, payment and design-request emails. |
| SSO Provider (Firebase Authentication) | Secondary | Verifies identity for email/password and Google sign-in, and sends verification and password-reset emails. |
| Cloud Storage Service (Cloudinary) | Secondary | Stores and serves uploaded images: products, banners, reviews, design references and receipts. |
| Payment Gateway (VNPay) | Secondary | Takes online payments and sends the signed payment result back to the platform. |
| Delivery Provider (GHTK) | Secondary | Quotes shipping fees, delivers retail parcels outside inner-city wards and reports each delivery status. |
| AI API (Gemini) | Secondary | Answers general questions in the AI chat from approved public information only. |

:::
