#### 4.6.1 Workshop Packages

![](assets/screens/live/75-workshop-packages.png)

This screen allows Managers to:

- View all workshop packages.
- Create a package as a draft and publish it.
- Edit a package.
- Stop selling a published package.

**Field Description**

| Field Name | Description |
| --- | --- |
| Package card | Status, name, description, price, ticket range and number of sessions. |
| **Package form** | |
| Name | Data type: string, required, at most 180 characters. |
| Public price | Data type: positive whole number in VND, required. |
| Minimum tickets | Data type: positive whole number. Default: 1. |
| Maximum tickets | Data type: whole number not lower than the minimum. It can be unlimited. |
| Required sessions | Data type: positive whole number. Default: 1. |
| Require the same branch | Check box, selected by default. All sessions of a booking take place at one branch. |
| Description | Data type: string, required, at most 1,000 characters. |
| Cover image | JPG, PNG or WebP file, optional, at most 5 MB. |
| Stop selling | Asks for confirmation. Existing bookings do not change. |
