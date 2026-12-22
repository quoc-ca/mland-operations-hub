#### 8.2.1 My Retail Orders

![](assets/screens/live/34-my-retail-orders.png)

This screen allows Members to:

- View their retail orders by status.
- Search orders by order code or product name.
- View the details of an order.
- Pay for an unpaid order or cancel it.

On the screen, they can also:

- Switch a delivery order to store pickup before the parcel leaves the branch.
- Buy the products of an order again.
- Review the products of a delivered order.

**Field Description**

| Field Name | Description |
| --- | --- |
| Status tabs | Options: All, To pay, To ship, To receive, Store pickup, Completed, Cancelled. Default: All. |
| Search | Data type: string, empty by default. Matches order code or product name. |
| Order card | Order code, branch, delivery method, status, products, quantity and total amount. |
| Order details | Order time, payment, delivery, deadlines and amount breakdown, shown when the card is expanded. |
| Pay | Shown while a VNPay order is held. Opens the payment page. |
| Cancel order | Shown for an unpaid order. Asks for confirmation. |
| Switch to store pickup | Shown for a delivery order until the parcel leaves the branch. The order is held for 72 hours once it is ready. |
