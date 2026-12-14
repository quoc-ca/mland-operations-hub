#### 4.5.1 Settlement Workspace

![](assets/screens/live/62-settlement-workspace.png)

![](assets/screens/live/62b-settlement-workspace-bill.png)

This screen allows Staff and Managers to:

- View the ticket bills that wait for collection or finalization.
- Open the bill of a ticket by its ticket code.
- Record a payment by VNPay or cash.
- Add services or extra charges agreed by the customer.
- Finalize the bill.

On the screen, they can also:

- As a Manager, mark a pending payment as failed, void a bill line or a cash collection, or correct a finalized bill.

**Field Description**

| Field Name | Description |
| --- | --- |
| Ticket code | Data type: string, required to open a bill. |
| Work | Options: All, To collect, To finalize. Default: All. |
| Branch | Manager only. Initial values: the branches of the Manager. Default: All branches. |
| Waiting bills | Ticket code, session, branch, work to do and amount. |
| **Ticket bill** | |
| Balance due / Total / Paid / Pending | Read-only amounts of the ticket in VND. |
| Finalize bill | Enabled when nothing is due or pending and the session has started. |
| Payments | Method, amount, status and actions of each payment. |
| **Record a payment** | |
| Method | Options: VNPay, Cash. Default: VNPay. |
| Amount | Data type: positive whole number in VND. Initial data: the balance due. VNPay needs at least 5,000 VND; cash is in whole thousands. |
| VNPay QR code | Shown after a VNPay payment is created. The customer scans it to pay. |
| **Add-ons and charges** | |
| Add-on | Initial values: active add-ons of the package at the branch. |
| Extra charge | Description, amount and reason, all required. |
| Customer agreed | Check box, required before a service or a charge is added. |
| **Bill correction** | |
| Overcharge refund | Manager only, on a finalized bill. Amount and reason are required; a refund request is created. |
