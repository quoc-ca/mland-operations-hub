#### 2.2.2 Change Email / Password

![](assets/screens/live/06-change-email-password.png)

This screen allows signed-in users to:

- Change their password after entering the current password.
- Request a change of sign-in email.

**Field Description**

| Field Name | Description |
| --- | --- |
| **Change password** | |
| Current password | Data type: masked string, required. An incorrect value is refused. |
| New password | Data type: masked string, required, at least 6 characters. |
| Confirm new password | Data type: masked string, required. It must match the new password. |
| Update password | Enabled when all three fields are filled. Hidden for an account that signs in only with Google. |
| **Change email** | |
| Current password | Data type: masked string, used to confirm the user's identity. |
| New email | Data type: email address, required. An email used by another account is refused. |
| Request email change | Sends a verification email to the new address. The current email stays in use until the new one is verified. |
