#### 2.2.3 Address Book

![](assets/screens/live/07-address-book.png)

This screen allows Members, Staff, Managers and Admins to:

- View their saved delivery addresses.
- Add a new address or edit an existing one.
- Delete an address after confirmation.
- Set an address as the default one.

**Field Description**

| Field Name | Description |
| --- | --- |
| Saved addresses | Number of saved addresses out of a maximum of 10. |
| Address card | Recipient name, phone number, full address, address type and default mark. The default address cannot be deleted while other addresses exist. |
| **Address form** | |
| Recipient name | Data type: string, required, at most 255 characters. |
| Phone number | Data type: 10-digit Vietnamese mobile number, required. |
| Province / City | Drop-down list, required. Initial data: the official list of provinces and cities. |
| Ward / Commune | Drop-down list, required. Initial data: the wards of the selected province. |
| Street address | Data type: string, required. House number and street name. |
| Address type | Options: Home, Office. |
| Set as default | Check box. The first address is always the default one. |
