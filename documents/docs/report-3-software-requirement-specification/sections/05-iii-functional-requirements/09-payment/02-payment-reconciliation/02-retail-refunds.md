#### 9.2.2 Retail Refunds

![](assets/screens/live/102-retail-refunds.png)

This screen allows Managers to:

- View the retail payments waiting for a refund and the refunded ones.
- Record the transaction code after refunding on the VNPay merchant portal.

**Field Description**

| Field Name | Description |
| --- | --- |
| Tabs | Options: Awaiting refund, Refunded. Default: Awaiting refund. Each tab shows its number of refunds. |
| Refund | Order code, branch, reason, refund amount, original VNPay transaction and creation time. 20 refunds per page. |
| Refund transaction code | Data type: string without spaces, required, at most 64 characters. |
| Confirm refunded | Asks for confirmation, then moves the refund to the Refunded tab with the Manager's name and time. |
