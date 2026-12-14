#### 13.1.3 Notification Requests

![](assets/screens/live/95-notification-requests.png)

This screen allows Admins and Managers to:

- View the email delivery log.
- Filter the log by status, event code and template code.
- View the delivery attempts of an email.
- Resend an email or cancel a waiting one, with a reason.

**Field Description**

| Field Name | Description |
| --- | --- |
| Auto refresh | Check box, cleared by default. Reloads the log every 30 seconds. |
| Delivery status | Options: All statuses, Pending, Sending, Waiting to retry, Sent, Failed, Outcome unknown, Cancelled. Default: All statuses. |
| Event code / Template code | Data type: string, empty by default. |
| Request list | ID, event code, template, masked recipient, status, attempts and creation time. 20 requests per page. |
| Request details | Delivery attempts with time, result and error, and the history of actions. |
| Resend with a new link/ticket | Issues a new access link or ticket and sends the email again. |
| Reason | Data type: string. Required to cancel an email, and at least 10 characters to resend one. |
