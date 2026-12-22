#### 8.1.2 Retail Checkout

![](assets/screens/live/33-retail-checkout.png)

This screen allows Members to:

- Review the selected products of each branch.
- Choose the delivery method and delivery address.
- Choose a voucher, loyalty points and the payment method.
- Place the order.

**Field Description**

| Field Name | Description |
| --- | --- |
| Delivery address | Recipient name, phone number and address. Default: the default address. Opens the address list dialog. |
| Order items | Read-only product, size, quantity and amount, grouped by branch. |
| Delivery method | Options: Store pickup (free), Delivery. Default: Store pickup. The delivery fee depends on the address. |
| Delivery time | Shown for inner-city delivery by the shop. Options: Any time, Office hours. |
| Voucher | Default: the voucher chosen in the cart, or the best valid voucher. |
| Loyalty points | Switch. Uses the available points on the amount left after the discounts. |
| Payment method | Options: VNPay (at least 5,000 VND), Cash at the counter. Default: VNPay. Cash is for store pickup only; the order is held for 3 days. |
| Payment details | Product total, delivery fee, product discount, voucher, points, total payment and amount saved. |
| Place order | Creates one order for each branch. VNPay opens the payment page. |

##### 8.1.2.1 Voucher Selection Dialog

![](assets/screens/live/33a-voucher-selection-dialog.png)

This screen allows Members to:

- Enter a voucher code or choose one of the listed vouchers.

**Field Description**

| Field Name | Description |
| --- | --- |
| Voucher code | Data type: string, at most 128 characters. |
| Voucher list | Discount, minimum order value, code and expiry date. Vouchers that cannot be used are disabled with the reason. |
| Confirm | Applies the selected voucher to the order. |

##### 8.1.2.2 Address List Dialog

![](assets/screens/live/33b-address-list-dialog.png)

This screen allows Members to:

- Choose a saved address for the order.
- Edit an address or add a new one.

**Field Description**

| Field Name | Description |
| --- | --- |
| Address list | Recipient name, phone number, full address and default mark. Default: the address in use. |
| Update | Opens the address form with the stored values. |
| Add a new address | Opens the new address dialog. |
| Confirm | Uses the selected address for the order. |

##### 8.1.2.3 New Address Dialog

![](assets/screens/live/33c-new-address-dialog.png)

This screen allows Members to:

- Add a delivery address without leaving the checkout.

**Field Description**

| Field Name | Description |
| --- | --- |
| Address form | Recipient name, phone number, province, ward, street address and address type, with the same rules as Address Book. |
| Set as default | Check box. Makes the new address the default one. |
| Done | Saves the address and returns to the address list. |
