#### 2.3.3 User Account Details

![](assets/screens/live/91-user-account-details.png)

This screen allows Admins to:

- View the information of one account.
- Edit the full name and phone number.
- Change the role and branch of a Staff or Manager account.
- Suspend an account or restore a suspended one.

On the screen, they can also:

- Resend the activation invitation of an account that is pending setup.

**Field Description**

| Field Name | Description |
| --- | --- |
| Account overview | Read-only account code, email, role, status, assigned branch, creation date and last update date. |
| **Profile information** | |
| Full name | Data type: string, required, at most 100 characters. |
| Phone number | Data type: phone number, optional, 7 to 30 characters. |
| Save profile | Saves the profile information. Not available for an Admin account. |
| **Role and branch** | |
| Internal role | Options: Branch staff, Branch manager. Default: the current role. |
| Work location | Initial values: all active branches. Default: the current assignment. |
| Update role and location | Saves the new role and branches. |
| **Account status** | |
| Suspend account | Requires a reason and a confirmation. The user is signed out. Not available for an Admin account. |
| Restore account | Shown for a suspended account. Returns it to the Active status, or to Pending setup when the invitation was not completed. |
| Resend invitation | Shown for an account pending setup. The old link stops working and a new 48-hour link is sent. |
| Copy invitation | Shown when the invitation email could not be sent. Opens the invitation text and link to copy and send by hand. |
