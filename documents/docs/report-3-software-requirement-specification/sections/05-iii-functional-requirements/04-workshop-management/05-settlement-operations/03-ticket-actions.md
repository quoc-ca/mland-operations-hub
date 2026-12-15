#### 4.5.3 Ticket Actions

![](assets/screens/live/65-ticket-actions.png)

This screen allows Staff and Managers to:

- Cancel one or more tickets of a booking for the buyer.
- Change one or more tickets of a booking to another session for the buyer.
- Verify the buyer with a code sent to the booking email.

On the screen, they can also:

- As a Manager, grant a ticket one extra change.

**Field Description**

| Field Name | Description |
| --- | --- |
| Tabs | Options: Cancel, Change. Default: Cancel. |
| Booking code | Data type: string, required to send the verification code. |
| Ticket code | Data type: string, required. Several codes are separated by commas or spaces. |
| Change type | Change tab. Options: Advance, Late arrival. Default: Advance. |
| New session | Change tab. Initial values: sessions that can replace the current one, with the seats left. |
| Reason | Data type: string, required, at most 1,000 characters. |
| Verification code | Data type: 6-digit number, required. |
| Cancel tickets / Change tickets | Enabled after the buyer is verified and a reason is entered. A price increase needs the buyer's confirmation. |
