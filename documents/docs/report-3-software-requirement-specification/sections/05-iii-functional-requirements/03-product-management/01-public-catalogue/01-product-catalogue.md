#### 3.1.1 Product Catalogue

![](assets/screens/live/08-product-catalogue.png)

This screen allows Guests and Members to:

- View the list of published products.
- Search products by name.
- Filter products by category, price range and stock state.
- Sort the product list.

On the screen, they can also:

- Open Product Details or add a size to the cart from the quick-add box.

**Field Description**

| Field Name | Description |
| --- | --- |
| Search | Data type: string, at most 200 characters, empty by default. Matches the product name. |
| Category | Initial values: all active categories. Default: All. |
| Sort by | Options: Default, Name A-Z, Price low to high, Price high to low, Newest. Default: Default. |
| Price from / Price to | Data type: whole numbers of 0 or more and below 1,000,000,000, in VND, empty by default. The lower bound cannot exceed the upper bound. |
| Only products in stock | Check box, cleared by default. |
| Apply | Applies the search, filters and sort order together. |
| Product card | Image, category, name, price after discount and best voucher, offers and stock state. Selecting the card opens Product Details. |
| Cart icon | Opens the quick-add box to choose a size, a branch and a quantity. |
| Pager | Moves between the result pages. |
