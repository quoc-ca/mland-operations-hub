#### 4.5.5 Refund Queue

![](assets/screens/live/82-refund-queue.png)

This screen allows Staff and Managers to:

- View the bank refund requests and their status.
- Enter the recipient's bank account, or resend the account link.
- As a Manager, approve a refund, record the bank transfer and confirm it as refunded.

On the screen, they can also:

- As a Manager, return a refund to account entry, close it or reopen it.

**Field Description**

| Field Name | Description |
| --- | --- |
| Status | Options: All, Waiting, Pending account, Pending approval, Pending transfer, Pending reconciliation, Refunded, Closed. Default: All. |
| Refund list | Refund number, ticket, reason, amount, status and masked bank account. |
| Bank account | Bank, account number and holder name, all required. Available while the refund is pending an account. |
| Show full account number | Manager only. Reveals the number until it is hidden again. |
| Approve | Manager only, for a refund pending approval. |
| Bank transaction reference | Data type: string, at most 128 characters. Required to record a transfer. |
| Receipt image | JPEG, PNG or WebP file, optional, at most 5 MB. |
| Confirm refunded | Manager only. Changes the refund to Refunded. |
