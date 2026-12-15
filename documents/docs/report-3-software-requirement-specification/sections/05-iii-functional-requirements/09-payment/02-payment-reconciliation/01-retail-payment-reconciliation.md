#### 9.2.1 Retail Payment Reconciliation

![](assets/screens/live/74-retail-payment-reconciliation.png)

This screen allows Managers to:

- View the retail VNPay payments that need manual checking.
- View the retail cash collected at a branch on one day.

On the screen, they can also:

- Search the VNPay payments and filter them by reason.

**Field Description**

| Field Name | Description |
| --- | --- |
| Tabs | Options: VNPay reconciliation, Daily cash. Default: VNPay reconciliation. |
| **VNPay reconciliation** | |
| Search | Data type: string, empty by default. Matches order code or transaction code. |
| Reason | Options: All reasons, Payment result unknown, Late payment or invalid order. Default: All reasons. |
| Payment list | Checkout, payment reference, VNPay transaction, amount, reason and time. 50 records per page. |
| **Daily cash** | |
| Branch | Initial values: the branches of the Manager. Default: the first branch. |
| Date | Data type: date, not later than today. Default: today. |
| Cash list | Time, order, amount, cash received, change and Staff member, with the total of the day. |
