#### 7.2.2 Custom Order Refunds

![](assets/screens/live/108-custom-order-refunds.png)

This screen allows Managers to:

- View the refund requests of custom orders.
- Record the transaction code after refunding on the VNPay merchant portal.

**Field Description**

| Field Name | Description |
| --- | --- |
| Tabs | Options: Awaiting refund, Refunded, All. Default: Awaiting refund. |
| Refund | Refund code, order code, amount, reason, original VNPay transaction and creation time. |
| Refund transaction code | Data type: string without spaces, required, at most 64 characters. |
| Confirm refunded | Records the code and moves the refund to the Refunded tab with its refund time. |
| Refresh | Reloads the list. |
