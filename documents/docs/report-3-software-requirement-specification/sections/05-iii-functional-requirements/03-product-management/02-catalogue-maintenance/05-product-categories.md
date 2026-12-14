#### 3.2.5 Product Categories

![](assets/screens/live/51-product-categories.png)

This screen allows Staff and Managers to:

- View and search product categories.
- Create a category or edit an existing one.
- Deactivate or reactivate a category.

**Field Description**

| Field Name | Description |
| --- | --- |
| **New category** | |
| Category name | Data type: string, required, at most 200 characters. |
| Category description | Data type: string, optional, at most 5,000 characters. |
| Create category | Creates the category in the Active status. |
| **Category list** | |
| Search | Data type: string, empty by default. Matches part of the category name. |
| Status | Options: All, Active, Inactive. Default: All. |
| Category | Name, status and description, with the edit action. |
| Deactivate / Activate | Shows the number of affected products and asks for confirmation. Products of an inactive category are not shown to customers. |
