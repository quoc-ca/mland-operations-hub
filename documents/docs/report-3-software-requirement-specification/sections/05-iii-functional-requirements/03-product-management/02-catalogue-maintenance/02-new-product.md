#### 3.2.2 New Product

![](assets/screens/live/48-new-product.png)

This screen allows Staff and Managers to:

- Create a product with its content, branches, sizes, prices, quantities and images.
- As Staff, save the product as a draft whose prices wait for a Manager.
- As a Manager, create the product with its prices applied, and publish it if needed.

**Field Description**

| Field Name | Description |
| --- | --- |
| Product name | Data type: string, required, at most 200 characters. |
| Category | Initial values: all active categories. Required. |
| Description | Data type: string, required, at most 5,000 characters. |
| Selling branches | Check boxes of the active branches in the user's scope. At least one is required. |
| Sizes | Whole numbers from 5 to 29, chosen one by one or as a range. At least one is required. |
| Price | Data type: positive whole number in VND for each size. It is a proposed price for Staff and the selling price for a Manager. |
| Quantity | Data type: whole number of 0 or more for each size at each branch. |
| Images | JPEG, PNG or WebP files, at most 10 images of 5 MB each. Each image has a description of at most 200 characters. |
| After creating | Manager only. Options: Not published yet, Publish now. Default: Not published yet. |
| Create product | Creates the product and opens Product Management Details. |
| Cancel | Returns to Product Management List without saving. |
