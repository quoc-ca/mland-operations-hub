#### 2.1.4 Internal Account Setup

![](assets/screens/live/106-internal-account-setup.png)

This screen allows invited Staff and Managers to:

- View the email and role of the invitation.
- Set a password, or link the Google account of the invited email.
- Activate the account and open the home page of their role.

**Field Description**

| Field Name | Description |
| --- | --- |
| Invitation information | Read-only invited email and assigned role. |
| Setup method | Options: Set a password, Link Google. Default: Set a password. |
| **Set a password** | |
| New password | Data type: masked string, required, at least 6 characters. |
| Confirm password | Data type: masked string, required. It must match the new password. |
| Complete setup and sign in | Saves the password, activates the account and signs the user in. |
| **Link Google** | |
| Sign in and link Google | Opens the Google sign-in page. The Google email must match the invited email. |
| **Unavailable link** | |
| Error message | Shown when the link is missing, expired or already used. |
| Go to sign in | Opens User Login. |
