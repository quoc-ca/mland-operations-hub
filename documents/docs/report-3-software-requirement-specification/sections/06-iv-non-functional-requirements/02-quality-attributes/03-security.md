### 2.3 Security

::: {.docx-table width="100%" columns="25%,75%" repeat-header="false"}

| Requirement | Description |
| --- | --- |
| Authentication required | Every page and action requires sign-in, except the home page, the public catalogue, workshop packages and sessions, public vouchers and reviews, the local ring design preview, Basic AI Support, guest workshop booking with its look-up links, and the payment return page. |
| Password protection | The system never stores passwords. Firebase holds the credentials; the system receives only a verified identity token. |
| Repeated sign-in attempts | The system sets no lockout threshold of its own. Firebase temporarily blocks repeated failed sign-ins, and the sign-in page then shows a "too many attempts" message. A guest booking verification code is blocked after 5 wrong entries and can be sent at most 15 times per hour, with 60 seconds between sends. |
| Account status | A suspended account, or an account whose setup is incomplete, cannot use protected functions. |
| Role and branch scope | Every request is checked against the user's role. Staff act only in their assigned branch, and Members see only their own records. |
| Payment integrity | A payment changes state only after its VNPay signature, reference, amount and status are verified. Card data is never entered into or stored by the system. |
| Duplicate requests | A repeated payment notification or command creates at most one result. Reusing a request key with different content is rejected. |
| Private files | Uploaded images are stored privately and shown only through the system, which reads them with signed links. Refund receipt, design request and chat images are shown only to permitted accounts. Uploads must be JPEG, PNG or WebP, at most 5 MB each. |
| Refund bank accounts | Refund bank account numbers are stored encrypted and are readable only by a Manager processing the refund. |
| Secrets | Provider keys and passwords are kept outside source code and are never shown on screens or in logs. |
| Usage limits | Basic AI Support allows 3 questions per Guest and 10 per Member each day. A Member may submit design images at most 3 times in 5 minutes. |
| Audit log | Payment confirmation, price publication, design review, custom quote, refund, pickup and delivery record the actor, time, record and reason. |
| Personal data retention | AI chat text is deleted after 30 days, and product view history and personal data in sent notifications after 90 days. Refund-link submissions are deleted 30 days after the link expires, and settlement notification data after 30 days. Refund receipt images are deleted 5 years after the refund ends. Delivery recipient name, phone and address stay with the order and are visible only to the Member and permitted Staff and Managers. GHTK receives them only for the shipments it delivers. |

:::
