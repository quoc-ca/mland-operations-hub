#### 2.2.1 User Profile

![](assets/screens/live/05-user-profile.png)

This screen allows Members, Staff, Managers and Admins to:

- View their account information and email verification status.
- Edit their full name and phone number after the email is verified.
- Open Change Email / Password or Address Book.

On the screen, they can also:

- Resend the verification email and reload the verification status.
- As a Member, turn personalized suggestions on or off and clear the viewing history.

**Field Description**

| Field Name | Description |
| --- | --- |
| Email verification status | Values: Verified, Not verified. The reload button checks the status again. |
| Account summary | Read-only name, role, email, phone number, account ID, account status and join date. |
| Quick actions | Links to profile editing, password change, email change and the address book. |
| **Edit profile** | |
| Full name | Data type: string, required, at most 100 characters. Initial data: the current name. |
| Phone number | Data type: phone number, optional, 7 to 30 characters. Initial data: the current phone number. |
| Save changes | Saves the profile. Disabled until the email is verified. |
| **Privacy** | |
| Personalized suggestions | On/off switch, Member only. It allows suggestions based on orders, the cart and viewed products. |
| Clear viewing history | Member only. Deletes the stored list of viewed products. |
