#### 2.3.2 New Internal Account

![](assets/screens/live/90-new-internal-account.png)

This screen allows Admins to:

- Create a Staff or Manager account and assign its branch.
- Send an activation invitation to the new user by email.
- View the created account, create another one or return to the list.

**Field Description**

| Field Name | Description |
| --- | --- |
| Sign-in email | Data type: email address, required. An email that already belongs to an account is refused. |
| Full name | Data type: string, required, at most 100 characters. |
| Phone number | Data type: phone number, optional, 7 to 30 characters. |
| Internal role | Options: Branch staff, Branch manager. Default: Branch staff. |
| Work location | Initial values: all active branches. Staff has exactly one branch; a Manager has one or more. |
| Create account | Creates the account in the Pending setup status and queues the invitation. The activation link is valid for 48 hours. |
| Cancel | Returns to User Account List without saving. |
