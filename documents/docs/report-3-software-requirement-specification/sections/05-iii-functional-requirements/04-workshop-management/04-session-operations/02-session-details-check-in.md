#### 4.4.2 Session Details / Check-in

![](assets/screens/live/54-session-details-check-in.png)

This screen allows Staff and Managers to:

- Check a participant in by ticket code or QR code.
- Look up the tickets of a booking in the session.
- Start the session and finalize attendance.
- View the attendance list.

On the screen, they can also:

- Resend the tickets of a booking.
- As a Manager, open or pause sales, assign Staff and cancel the session.

**Field Description**

| Field Name | Description |
| --- | --- |
| Ticket code | Data type: string. Typed or scanned from the ticket QR code. |
| Booking code | Data type: string. Lists the tickets of the booking in this session. |
| Session information | Read-only capacity, check-in opening time and assigned Staff. |
| Start session | Changes the session to In progress. |
| Finalize attendance | Enabled while the session is in progress. Check-in is closed afterwards. |
| **Attendance list** | |
| Filter tabs | Options: All, Checked in, Not checked in, No-show. Default: All. |
| Participant row | Ticket code, booking code, status, check-in time and actions, including the link to the ticket bill. |
| **Manager actions** | |
| Reschedule quota | Data type: whole number of 0 or more. Default: 25% of the capacity, at least 1. |
| Staff assignment | Initial values: Staff of the branch. Staff can be assigned or removed. |
| Cancel session | Requires a cancellation reason and a note. |
