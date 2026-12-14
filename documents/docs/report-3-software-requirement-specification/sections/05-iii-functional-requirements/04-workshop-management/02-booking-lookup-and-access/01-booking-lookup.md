#### 4.2.1 Booking Lookup

![](assets/screens/live/23-booking-lookup.png)

![](assets/screens/live/23-booking-lookup-member.png)

![](assets/screens/live/23-booking-lookup-member-detail.png)

This screen allows Guests and Members to:

- As a Guest, find a booking by its code and the contact used for booking.
- As a Member, view the list of their own bookings and open one.
- View the status, tickets, sessions and payment information of a booking.
- Pay for a held booking or release the hold.

On the screen, they can also:

- Change the schedule of a ticket, cancel a ticket or send it to a companion.
- Resend the confirmation email and open the bill of a ticket.
- As a Member, write a review after attending.

**Field Description**

| Field Name | Description |
| --- | --- |
| **Guest lookup** | |
| Booking code | Data type: string, required. |
| Email / Phone number | One of the two is required and must match the booking. |
| Look up | Shows the booking, or a message when no booking matches. |
| **Member list** | |
| Booking list | Code, status, package, tickets, sessions and amount paid. 10 bookings per page. |
| **Booking details** | |
| Booking status | Values: Awaiting payment, Confirmed, Cancelled, Hold expired. |
| Time left to pay | Countdown of the 10-minute payment window, with the pay and release actions. |
| Ticket | Ticket code, status, package, session, ticket price, amount paid, balance due and recipient. |
| Check-in QR code | QR code of the ticket shown at the branch. Hidden while the ticket is sent to a companion. |
| Change schedule | Lists the sessions that can replace the current one. Some changes wait for approval by Staff or a Manager. |
| Cancel ticket | Requires a reason. The amount paid at booking is not refunded. |
| Send ticket | Data type: email address of the companion. A ticket can be sent at most three times online, the first time included. |
| Resend / Revoke ticket | Shown for a sent ticket. Sends it again to the same companion, or returns it to the buyer with a new QR code. Neither uses a send. |
