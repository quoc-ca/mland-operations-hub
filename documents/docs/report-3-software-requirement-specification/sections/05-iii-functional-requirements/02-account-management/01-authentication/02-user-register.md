#### 2.1.2 User Register

![](assets/screens/live/03-user-register.png)

This screen allows Guests to:

- Create a Member account with an email and a password.
- Create a Member account with a Google account.
- Receive a verification email after registering with an email.

On the screen, they can also:

- Open User Login when they already have an account.

**Field Description**

| Field Name | Description |
| --- | --- |
| Sign in with Google | Creates the Member account from the selected Google account. |
| Email | Data type: email address, required. An email already in use is refused. |
| Password | Data type: masked string, required, at least 6 characters. |
| Confirm password | Data type: masked string, required. It must match the password. |
| Terms notice | Read-only text stating that registration accepts the terms of use. |
| Register | Creates the account, sends the verification email and signs the user in. |
| Sign in | Opens User Login. |
