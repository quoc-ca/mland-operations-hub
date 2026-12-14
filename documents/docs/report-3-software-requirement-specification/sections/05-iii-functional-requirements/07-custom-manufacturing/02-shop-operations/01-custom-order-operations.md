#### 7.2.1 Custom Order Operations

![](assets/screens/live/99-custom-order-operations.png)

This screen allows Staff and Managers to:

- View the custom orders by production stage.
- Search the custom orders.
- Move a paid order to the next stage.
- Record the store pickup of a finished order.
- As Staff, deliver an order in the inner city and record the result.

On the screen, they can also:

- Open the ring specification and the original design request.

**Field Description**

| Field Name | Description |
| --- | --- |
| Summary | Number of orders in Preparing production, In production, Ready for fulfilment, Ready for pickup and Completed. |
| Search | Data type: string, empty by default. Matches order code, request code, customer name or email. |
| Stage tabs | Options: Preparing production, In production, Ready for fulfilment, Awaiting shipper, Scheduling, Scheduled, Out for delivery, Returning, Ready for pickup, Completed, Cancelled, All. Default: Preparing production. |
| Order card | Order code, stage, creation date, amount, customer, receiving method, address or pickup branch, delivery fee and design details. |
| Production action | Start crafting or finish crafting, depending on the stage. Asks for confirmation. |
| Packed | Moves a delivery order to Awaiting shipper. |
| Confirm customer pickup | Completes an order in Ready for pickup. |
| Delivery appointment | Staff only. Date and time slot: Morning, Afternoon or Evening. A reason is required when the shop reschedules. |
| Delivery result | Staff only. Options: Delivered, Delivery failed, Failed inspection. A reason is required for the last two. |
