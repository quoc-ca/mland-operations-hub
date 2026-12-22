#### 7.1.3 Custom Order Checkout

![](assets/screens/live/107-custom-order-checkout.png)

This screen allows Members to:

- Choose inner-city delivery or store pickup for a custom order.
- Review the total payment and the payment deadline.
- Pay the approved quote in full through VNPay.

On the screen, they can also:

- Add a delivery address.
- Cancel the unpaid order.

**Field Description**

| Field Name | Description |
| --- | --- |
| Payment deadline | Read-only date and time when the quote expires. |
| Fulfilment method | Options: Inner-city shop delivery (30,000 VND), Direct store pickup (free). Default: Inner-city shop delivery. |
| **Inner-city delivery** | |
| Delivery address | Initial values: the Member's saved addresses. The address must be in an inner-city ward served by a branch. |
| Add new address | Opens the address form with the same rules as Address Book. |
| Preferred delivery window | Options: Any time of day (8:00-20:00 daily), Office hours (8:00-17:00, Monday to Friday). Default: Any time of day. |
| **Store pickup** | |
| Pickup branch | Initial values: active branches. One branch is required. The ring is held with no time limit. |
| **Payment summary** | |
| Crafting price | Read-only amount of the approved quote. |
| Delivery fee | Read-only. 30,000 VND for inner-city delivery, 0 VND for store pickup. |
| Total VNPay payable | Read-only sum of the crafting price and the delivery fee. |
| Pay with VNPay | Opens the VNPay payment page. Disabled until the receiving information is valid. |
| Cancel order | Asks for confirmation, then cancels the unpaid order. |
