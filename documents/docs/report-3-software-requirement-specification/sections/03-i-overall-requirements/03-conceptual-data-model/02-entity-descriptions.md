### 3.2 Entity Descriptions

**Entity: Account**

| Field | Value |
| --- | --- |
| Purpose | Every person who signs in to the system, regardless of role. Guest customers do not need an Account. |
| Key business attributes | Firebase UID, login email, email verification time, full name, phone, role (Member / Staff / Manager / Admin), saved delivery addresses, personalization choice and account status. |
| Business identity | Firebase UID is unique across the system. Email is not used as the account identity. An account has at most 10 saved addresses. |
| Status / lifecycle | Active · Pending setup (internal account not yet activated) · Suspended (protected access blocked, history kept). |

**Entity: Branch**

| Field | Value |
| --- | --- |
| Purpose | A Mland branch that runs workshops, holds ready-ring stock and fulfils orders. |
| Key business attributes | Branch code, display name, address and the inner-city wards that its Staff deliver to. |
| Business identity | Branch code is unique. |
| Status / lifecycle | Active or inactive. An inactive branch cannot receive new sessions or orders. |

**Entity: Product Category**

| Field | Value |
| --- | --- |
| Purpose | Groups ready-ring products for browsing and filtering. |
| Key business attributes | Category name and description. |
| Business identity | Category name is unique (case-insensitive). |
| Status / lifecycle | Active or inactive. Inactive categories are hidden from the public catalogue. |

**Entity: Product**

| Field | Value |
| --- | --- |
| Purpose | A ready-ring product sold to Members. |
| Key business attributes | Product name, description, category, images and publish flag. |
| Business identity | Each product has its own identifier; product names are not required to be unique. |
| Status / lifecycle | Unpublished · Published (after Manager approval of content and price) · Deleted (soft delete, history kept). |

**Entity: Product Variant**

| Field | Value |
| --- | --- |
| Purpose | One ring size of a product, with its own price and stock at each branch. |
| Key business attributes | Ring size, SKU, applied price, proposed price with its Manager decision, stock per branch and sale flag. |
| Business identity | SKU is unique. A product has at most one variant per ring size. |
| Status / lifecycle | Sale enabled or disabled. A price change takes effect only after a Manager approves the price proposal. |

**Entity: Cart**

| Field | Value |
| --- | --- |
| Purpose | The shopping cart of a Member before checkout. |
| Key business attributes | Member, and for each line: variant, branch and quantity. |
| Business identity | Each Member has at most one cart. |
| Status / lifecycle | No status. Lines are added, changed or removed until checkout. |

**Entity: Retail Order**

| Field | Value |
| --- | --- |
| Purpose | An order placed by a Member from the cart and fulfilled by one branch. |
| Key business attributes | Member, branch, checkout reference, fulfilment method (pickup, branch delivery or GHTK), shipping charge, discount, payable amount, payment deadline, recipient details, pickup deadline and cancellation reason. |
| Business identity | Each order has its own identifier. Orders created from the same cart share one checkout reference and one payment. |
| Status / lifecycle | Accepted unpaid → Payment initiated → Paid → Completed, or Expired / Cancelled. A paid order is cancelled when it is not collected, cannot be delivered or fails inspection. |

**Entity: Retail Order Item**

| Field | Value |
| --- | --- |
| Purpose | One variant bought in a retail order. |
| Key business attributes | Order, variant, quantity, unit price and line total. |
| Business identity | Each line has its own identifier within its order. |
| Status / lifecycle | No status. Price and quantity are frozen at checkout and are not recalculated later. |

**Entity: Shipment**

| Field | Value |
| --- | --- |
| Purpose | The delivery of a retail order by branch Staff or by GHTK. |
| Key business attributes | Order, branch, tracking number, recipient address, delivery Staff, appointment, customer reschedules and failed attempts. |
| Business identity | One shipment per order; the tracking number is unique. |
| Status / lifecycle | Branch delivery: Preparing → Awaiting a shipper → Awaiting appointment → Appointment set → Out for delivery → Delivered. GHTK: Preparing → Waiting for GHTK pickup → Handed to GHTK → Delivered. An undelivered order moves to Awaiting return → Back in the shop. |

**Entity: Workshop Package**

| Field | Value |
| --- | --- |
| Purpose | A workshop offer that customers book, such as a ring-making course. |
| Key business attributes | Name, description, cover image, public price, minimum and maximum participants, required number of sessions and scheduling rules. |
| Business identity | Each package has its own identifier. |
| Status / lifecycle | Draft → Published → Retired. Only published packages can be booked. |

**Entity: Workshop Session**

| Field | Value |
| --- | --- |
| Purpose | One scheduled workshop at a branch on a given date and time slot. |
| Key business attributes | Branch, date, start and end time, capacity and check-in opening time. |
| Business identity | Session reference is unique. |
| Status / lifecycle | Draft → Published → Sales paused → In progress → Attendance finalized; or Cancellation requested → Cancelled. |

**Entity: Workshop Add-on**

| Field | Value |
| --- | --- |
| Purpose | An extra item or service sold during a workshop, charged to the ticket folio. |
| Key business attributes | Package, branch, description and price. |
| Business identity | Add-on reference is unique. |
| Status / lifecycle | Draft → Active → Retired. |

**Entity: Booking Group**

| Field | Value |
| --- | --- |
| Purpose | One booking made by a Member or Guest buyer for one or more participants. |
| Key business attributes | Group code, buyer, contact email and phone, payment mode, amount to collect, hold expiry and payment deadline. |
| Business identity | Group code is unique. |
| Status / lifecycle | Pending payment → Confirmed; or Expired / Cancelled. A late payment that meets every condition confirms an Expired group again. |

**Entity: Ticket**

| Field | Value |
| --- | --- |
| Purpose | One participant's place in a booking group, used for check-in, changes and cancellation. |
| Key business attributes | Ticket code, booking group, package, participant order, QR reference, recipient email, number of changes used, session changes applied and cancellation reason. |
| Business identity | Ticket code and QR reference are unique. A ticket can be cancelled only once. |
| Status / lifecycle | Pending payment → Confirmed → Completed or No-show; or Expired / Cancelled. Financial state: Unpaid → Deposit paid → Fully paid, or Refund pending → Refunded. |

**Entity: Folio**

| Field | Value |
| --- | --- |
| Purpose | The bill of a ticket after the workshop, combining the deposit, add-on charges and the remaining amount. |
| Key business attributes | Ticket, booking group, amount after promotion, accepted deposit, additional charges, remaining amount and finalization time. |
| Business identity | Bill reference is unique; one folio per ticket. |
| Status / lifecycle | Open → Finalized; or Closed after a cancellation, a refund or a no-show. |

**Entity: Payment**

| Field | Value |
| --- | --- |
| Purpose | Money received for a booking group, a ticket folio, a retail checkout or a custom order. |
| Key business attributes | Paid target, method (VNPay or cash), amount, cash rounding, provider reference and confirmation time. |
| Business identity | Payment reference and VNPay merchant reference are unique. |
| Status / lifecycle | Pending → Success, Failed or Expired for VNPay attempts. Folio collections: Pending verification → Confirmed, Failed or Voided. |

**Entity: Refund Request**

| Field | Value |
| --- | --- |
| Purpose | Money that Mland must return to a customer for a booking group, a retail order or a custom order. |
| Key business attributes | Refunded booking group or order, amount, reason, recipient bank account (masked), approver, transfer reference and transfer proof. |
| Business identity | Request reference is unique. |
| Status / lifecycle | Workshop refund: Pending account → Pending approval → Pending transfer → Pending reconciliation → Refunded; or Closed unreachable. Order refund: Pending → Refunded. |

**Entity: Ring Design**

| Field | Value |
| --- | --- |
| Purpose | A ring designed in the configurator from material, shape, gemstones and attachments, from the beginning or from a suggested model. |
| Key business attributes | Owner, design mode (2D or 3D), suggested model used, material, shape, ring size, selected components, estimated price, difficulty score, difficulty level and scoring policy version. |
| Business identity | Design reference and version together identify one immutable design version. |
| Status / lifecycle | Draft → Saved → Archived; an archived design can be restored. The evaluation only gives an advisory workshop recommendation; a design is never attached to a workshop booking. |

**Entity: Design Request**

| Field | Value |
| --- | --- |
| Purpose | A request from a Member to have a custom ring designed from a description, reference images, and optionally a saved ring design owned by the Member. |
| Key business attributes | Owner, description, reference images, image consent, ring design snapshot, review decision and quotes. |
| Business identity | Request reference is unique. |
| Status / lifecycle | Need review → Waiting for Manager → Accepted; or Rejected. Clarification required and a quote rejected by the Manager both return to Need review. |

**Entity: Custom Order**

| Field | Value |
| --- | --- |
| Purpose | An order to make a custom ring, created when a Manager approves the quote of a design request. |
| Key business attributes | Member, design request, approved quote, receiving method (store pickup or inner-city delivery), branch, delivery address and window, delivery fee, production status and fulfilment status. |
| Business identity | Custom order reference is unique; one custom order per design request. |
| Status / lifecycle | Waiting for full payment → Paid → In production → Ready for fulfilment or Ready for pickup → Completed; or Cancelled. |

**Entity: Promotion**

| Field | Value |
| --- | --- |
| Purpose | A voucher or automatic discount for products or workshops. |
| Key business attributes | Kind (voucher or automatic discount), scope (product or workshop), voucher code, total limit, limit per Member and distribution (public or claim required). |
| Business identity | Voucher code is unique (case-insensitive). |
| Status / lifecycle | Enabled or Paused. Each change creates a new immutable revision. |

**Entity: Loyalty Wallet**

| Field | Value |
| --- | --- |
| Purpose | The point balance of a Member. |
| Key business attributes | Member, available points and held points. |
| Business identity | One wallet per Member. |
| Status / lifecycle | No status. The balance changes only through point transactions. |

**Entity: Point Transaction**

| Field | Value |
| --- | --- |
| Purpose | One movement of points in a wallet. |
| Key business attributes | Wallet, kind (earn, hold, consume, release, reverse), change in balance, change in held points and time. |
| Business identity | Each entry has its own identifier; entries are never edited. |
| Status / lifecycle | Append-only. A mistake is corrected by a reversing entry. |

**Entity: Review**

| Field | Value |
| --- | --- |
| Purpose | A customer review of a product or workshop. |
| Key business attributes | Reviewer, target, rating, text, images and Manager reply. |
| Business identity | Each review has its own identifier; one review per eligible purchase or booking. |
| Status / lifecycle | Public → Hidden by Staff or a Manager. Only a Manager restores a hidden review or sets a review to Removed, which is final. |

**Entity: Consultation Conversation**

| Field | Value |
| --- | --- |
| Purpose | A chat between a Member and Staff or a Manager about a ring design, a design request or a general question. |
| Key business attributes | Member, optional design snapshot, optional assigned branch, the consultant who claimed it, and messages with text and images. |
| Business identity | Conversation reference is unique. |
| Status / lifecycle | Open → Closed; a closed conversation can be reopened. |

**Entity: Notification**

| Field | Value |
| --- | --- |
| Purpose | An email sent to a customer or staff member about a business event. |
| Key business attributes | Business event, template, recipient (masked), attempt count and next attempt time. |
| Business identity | The business event reference, template and recipient identify one original notification; a resend is a separate linked notification. |
| Status / lifecycle | Pending → Processing → Sent; or Retry scheduled → Failed after the last attempt; Unknown outcome when sending is interrupted; Cancelled before sending. |
