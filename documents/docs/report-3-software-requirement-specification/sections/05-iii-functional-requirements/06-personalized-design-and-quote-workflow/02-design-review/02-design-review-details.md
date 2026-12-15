#### 6.2.2 Design Review Details

![](assets/screens/live/56-design-review-details.png)

This screen allows Staff and Managers to:

- View the description, specification and images of a design request.
- As Staff, accept the request with a quote, reject it or ask for clarification.
- As a Manager, approve or reject the quote prepared by Staff.

**Field Description**

| Field Name | Description |
| --- | --- |
| Request information | Read-only reference, design version, status, description and clarification replies. |
| Design specification | Material, shape, size, gemstones, engraving, estimated price and drawings. |
| Reference images | Images sent by the customer. An image can be enlarged. |
| **Staff decision** | |
| Decision | Options: Accept, Reject, Need clarification. Default: Accept. |
| Total amount | Data type: whole number from 1 to 1,000,000,000 VND. Required when accepting. |
| Payment deadline | Data type: whole number from 24 to 72 hours. Default: 72. Required when accepting. |
| Pricing basis | Data type: string, optional. |
| Explanation | Data type: string, at most 2,000 characters. Required when rejecting or asking for clarification. |
| Submit | Asks for confirmation, then records the decision. The quote waits for a Manager's approval. |
| **Manager approval** | |
| Approve | Asks for confirmation. Creates the custom order and starts the payment deadline. |
| Reject | Requires a reason. The request returns to Staff, who decide again; the Member does not see the reason. |
