### 3.4 UC-11 Send Ticket to Recipient

#### UC Name

UC-11 Send Ticket to Recipient

#### Primary Actors

Guest, Member

#### Secondary Actors

Mail Gateway (SMTP)

#### Description

As a Guest or Member buyer, I want to send a ticket to the person who will attend so that they can check in with their own QR code.

#### Preconditions

- The booking group is confirmed and the ticket is confirmed.
- The ticket has not been checked in.
- A Member owns the booking group; a Guest has opened the group by booking lookup.

#### Normal Flow

***Send Ticket to Recipient***

1. The actor selects Send ticket on a ticket.
2. The system shows the recipient email field and the online sends left.
3. The actor enters the recipient email.
4. The system checks that the email belongs to neither the current recipient nor the buyer.
5. The actor confirms with Send ticket.
6. The system verifies that the actor is the buyer of the booking group.
7. The system revokes the current QR code of the ticket and issues a new one.
8. The system records the recipient email and counts one online send.
9. The system sends the ticket with the new QR code to the recipient email through the Mail Gateway.
10. The system confirms that the ticket was sent to the recipient email (MSG172).

#### Alternative Flows

***Step 1.1 Staff or Manager Acts for the Buyer at the Counter***

1. The Staff or Manager enters the ticket, the recipient email and a reason.
2. The system sends a verification code to the group contact email through the Mail Gateway.
3. The Staff or Manager enters the code that the buyer reads out.
4. The system verifies the code and the operator's location scope and session assignment.
5. The use case continues at step 7, and the send is not counted as an online send.

***Step 1.2 Buyer Resends the Ticket***

1. The actor selects Manage the sent ticket on a ticket that has a recipient.
2. The actor selects Resend.
3. The system verifies the buyer as in step 6.
4. The system sends the same QR code to the current recipient again and counts no online send.
5. The system confirms that the ticket was sent again (MSG172).
6. The use case ends with the recipient unchanged.

***Step 1.3 Buyer Revokes the Ticket***

1. The actor selects Manage the sent ticket and then Revoke ticket.
2. The system warns that the QR code of the recipient will stop working (MSG241).
3. The actor confirms the revocation.
4. The system verifies the buyer as in step 6.
5. The system voids the recipient's QR code and issues a new one to the buyer.
6. The system informs the old recipient email that the ticket was revoked and counts no online send.
7. The system confirms that the ticket is back with the buyer (MSG238).
8. The use case ends with no recipient on the ticket.

***Step 1.4 Ticket Is Resent Too Soon***

1. The system refuses a resend within 60 seconds of the previous send (MSG237).
2. The use case ends with the recipient unchanged.

***Step 2.1 Online Send Limit Is Reached***

1. The system disables the email field because the ticket has used all 3 online sends (MSG173).
2. The actor may still resend or revoke the ticket, or ask for help at the store.
3. The use case ends without changing the recipient.

***Step 4.1 Email Already Holds the Ticket***

1. The system informs the actor that the email belongs to the current recipient or the buyer (MSG236).
2. The use case continues at step 3.

***Step 6.1 Guest Must Verify as the Buyer***

1. The system asks the Guest to verify as the buyer.
2. The Guest requests a verification code.
3. The system sends a 6-digit code to the group contact email through the Mail Gateway.
4. The Guest enters the code.
5. The system verifies the code and issues a single-use buyer proof.
6. The use case continues at step 7.

***Step 6.2 Verification Code Is Wrong, Locked or Expired***

1. The system informs the Guest that the code is wrong, locked or expired (MSG171).
2. The use case continues at step 2 of Step 6.1.

***Step 6.3 Verification Code Is Requested Too Often***

1. The system refuses a new code and shows when the Guest can ask again (MSG239).
2. The use case continues at step 2 of Step 6.1 after that time.

***Step 6.4 Actor Is Not the Buyer***

1. The system refuses the request because only the buyer may send the ticket (MSG175).
2. The use case ends without changing the recipient.

***Step 7.1 Ticket Is Not Confirmed or Is Checked In***

1. The system refuses the request because the ticket is not confirmed or is already checked in (MSG174).
2. The use case ends without changing the recipient.

***Step 9.1 Ticket Had an Earlier Recipient***

1. The system informs the old recipient email that the ticket no longer works for it.
2. The use case continues at step 10.

#### Postconditions

- The ticket is linked to the recipient email and its valid QR code was emailed there.
- Only the newest QR code of the ticket can be used; the buyer no longer sees the QR code of a sent ticket.
- The audit keeps the old and new recipient emails masked.
- The recipient gets ticket access only, not the buyer's management rights.

#### Business Rule

BR-86, BR-91, BR-92, BR-93, BR-94
