### 3.12 UC-36 Collect Ticket Balance

#### UC Name

UC-36 Collect Ticket Balance

#### Primary Actors

Staff, Manager

#### Secondary Actors

Payment Gateway (VNPay)

#### Description

As a Staff member or a Manager, I want to collect a ticket's remaining balance by VNPay or cash so that the folio is finalized when nothing is owed.

#### Preconditions

- The actor is signed in as an active Manager, or as active Staff assigned to a session of the ticket.
- The ticket has an Open folio with a balance due above 0.
- No VNPay part of the folio is pending verification.

#### Normal Flow

***Collect Ticket Balance in Cash***

1. The actor opens the ticket folio from the waiting bill list or by its ticket code.
2. The system shows the folio lines, the collections and the balance due.
3. The actor selects cash as the collection method.
4. The actor enters the amount in whole thousands of VND.
5. The actor submits the collection.
6. The system checks the actor's access, the folio state and the amount.
7. The system records the cash collection as confirmed.
8. The system records the collection in the audit log.
9. The system recomputes the balance due.
10. The system finalizes the folio because a session has started, the balance due is 0 and nothing is pending.
11. The system confirms that the collection has been recorded and the folio finalized (MSG215).

#### Alternative Flows

***Step 1.1 Ticket Has No Folio***

1. The system informs the actor that no folio matches the ticket code (MSG246).
2. The use case ends without collecting money.

***Step 1.2 Actor Looks for Waiting Bills***

1. The system lists the waiting bills in the actor's scope, with the oldest first session on top.
2. The actor filters the list by work to do: collect or finalize; a Manager also filters by location.
3. The actor opens one bill.
4. The use case continues at step 2.

***Step 1.3 No Bill Is Waiting***

1. The system shows that no bill is waiting (MSG221).
2. The use case ends.

***Step 3.1 Customer Pays by VNPay***

1. The actor selects VNPay and enters the amount.
2. The system checks the VNPay minimum and reserves this part of the balance.
3. The system creates a VNPay checkout and shows its QR code and validity time (MSG216).
4. The customer pays on their own phone through the Payment Gateway.
5. The system receives the signed VNPay confirmation and confirms the collection.
6. The system shows that the VNPay payment has succeeded (MSG217).
7. The use case continues at step 8.

***Step 3.2 VNPay Amount Is Below the Minimum***

1. The system warns that a VNPay part or the remainder after it would be under 5,000 VND (MSG218).
2. The system creates no VNPay checkout.
3. The use case continues at step 3.

***Step 3.3 VNPay Payment Fails***

1. The system marks the VNPay part as failed after a signed failure, or after 24 hours without a payment.
2. The system leaves the balance due unchanged.
3. The use case continues at step 3.

***Step 4.1 Cash Amount Is Not in Whole Thousands***

1. The system refuses the amount and suggests how to split it between cash and VNPay (MSG222).
2. The use case continues at step 3.

***Step 4.2 Small Final Balance Is Rounded Up***

1. The system finds that the whole balance is below 5,000 VND and is not a whole thousand.
2. The system asks the actor to collect the next whole thousand in cash (MSG223).
3. The actor submits the collection.
4. The system applies only the balance due and records the difference as rounding that is not returned.
5. The use case continues at step 8.

***Step 4.3 Remaining Balance Could Not Be Collected***

1. The system refuses an amount whose remainder fits neither cash nor VNPay (MSG224).
2. The use case continues at step 4.

***Step 4.4 Amount Is Above the Balance Due***

1. The system refuses the amount and shows the balance due (MSG225).
2. The use case continues at step 4.

***Step 6.1 Actor Is Outside the Ticket's Branch Scope***

1. The system refuses the collection (MSG01).
2. The use case ends without collecting money.

***Step 6.2 Staff Is Not Assigned to the Ticket's Session***

1. The system refuses the collection (MSG212).
2. The system records the refusal in the audit log.
3. The use case ends without collecting money.

***Step 6.3 VNPay Part Is Still Pending***

1. The system refuses a new collection until the pending VNPay part is confirmed or failed (MSG219).
2. The use case ends without collecting money.

***Step 6.4 Amount or Folio State Is Not Valid***

1. The system refuses the collection with the reason, such as a finalized folio or no balance due (MSG244).
2. The system records no collection.
3. The use case continues at step 4.

***Step 9.1 VNPay Money Exceeds the Balance Due***

1. The system keeps the VNPay payment in full.
2. The system opens a bank refund request for the amount above the balance.
3. The use case continues at step 10.

***Step 10.1 Balance Due Remains***

1. The system keeps the folio Open with the new balance due.
2. The system confirms that the collection has been recorded (MSG215).
3. The use case continues at step 3.

***Step 10.2 Session Has Not Started***

1. The system keeps the fully paid folio Open until a session of the ticket has started.
2. The actor selects to finalize the bill after the session has started.
3. The system finalizes the folio and confirms it (MSG226).
4. The use case ends.

#### Postconditions

- Each collection records method, amount, status, reference, actor and time on the ticket folio.
- Confirmed collections reduce the balance due; a pending VNPay part does not.
- The folio is Finalized only when a session has started, the balance due is 0 and no collection is pending.
- VNPay money above the balance is kept in full and returned by a bank refund.

#### Business Rule

BR-113, BR-116, BR-117, BR-118, BR-125, BR-126
