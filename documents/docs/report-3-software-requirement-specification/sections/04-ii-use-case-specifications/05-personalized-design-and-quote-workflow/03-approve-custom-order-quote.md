### 5.3 UC-62 Approve Custom Order Quote

#### UC Name

UC-62 Approve Custom Order Quote

#### Primary Actors

Manager

#### Secondary Actors

Mail Gateway (SMTP)

#### Description

As a Manager, I want to approve or reject the quote prepared by Staff so that the Member only pays a price that Mland has checked.

#### Preconditions

- The Manager is signed in and is neither the owner nor the reviewer of the design request.
- The design request has a latest quote waiting for the Manager.

#### Normal Flow

***Approve Custom Order Quote***

1. The Manager opens a design request waiting for the Manager in the design review queue.
2. The system shows the design, the estimated price, the quote amount, the payment period and the Staff note.
3. The Manager selects Approve quote.
4. The system asks the Manager to confirm the approval.
5. The Manager confirms the approval.
6. The system checks the Manager role and that the quote is the latest pending one.
7. The system records the approval and sets the design request to Accepted.
8. The system creates the custom order waiting for full payment.
9. The system starts the payment period and emails the price and the deadline to the Member.
10. The system confirms that the quote has been approved (MSG280).

#### Alternative Flows

***Step 3.1 Manager Rejects the Quote***

1. The Manager selects Reject quote and enters the reason.
2. The Manager confirms the rejection.
3. The system records the rejection and returns the design request to the Need review status.
4. The system shows the reason to Staff only.
5. The system confirms that the request has been returned to Staff (MSG433).
6. The use case ends; Staff decides again in UC-39 Review Custom Design Request.

***Step 3.2 Rejection Reason Is Missing***

1. The system asks the Manager to enter the rejection reason (MSG432).
2. The use case continues at step 3.1.1.

***Step 5.1 Manager Cancels the Confirmation***

1. The Manager cancels the confirmation dialog.
2. The use case continues at step 2.

***Step 6.1 Actor Is Not Allowed to Decide***

1. The system refuses the decision (MSG01).
2. The use case ends without a decision.

***Step 6.2 Quote Is No Longer the Latest Pending Quote***

1. The system informs the Manager that the quote can no longer be decided (MSG279).
2. The system keeps the quote unchanged.
3. The use case ends without a decision.

#### Postconditions

- The quote records the deciding Manager and the decision.
- After approval, one custom order exists and waits for the Member's full payment before the deadline.
- After rejection, no custom order exists and the design request waits for Staff again.

#### Business Rule

BR-06, BR-151
