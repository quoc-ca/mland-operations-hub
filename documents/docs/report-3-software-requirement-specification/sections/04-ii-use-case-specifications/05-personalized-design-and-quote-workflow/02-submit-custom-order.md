### 5.2 UC-31 Submit Custom Order

#### UC Name

UC-31 Submit Custom Order

#### Primary Actors

Staff

#### Secondary Actors

None

#### Description

As a Staff member, I want to submit the price of a suitable design request to the Manager so that it can become a custom order.

#### Preconditions

- The actor is signed in as Staff and is not the owner of the request.
- The design request is in the Need review status.

#### Normal Flow

***Submit Custom Order***

1. The Staff member opens the design request and chooses the Accept decision.
2. The system shows the quote form and the estimated price of the attached ring design.
3. The Staff member enters the total quote amount.
4. The Staff member enters the payment period, from 24 to 72 hours.
5. The Staff member enters an optional note explaining the price.
6. The Staff member selects Submit decision.
7. The system checks the amount and the payment period.
8. The system asks the Staff member to confirm the decision and the quote.
9. The Staff member confirms.
10. The system checks the role, the request status and the request version.
11. The system creates a new quote version with the amount in VND and the payment period.
12. The system sets the request to Waiting for Manager.
13. The system confirms that the quote has been sent to the Manager (MSG278).

#### Alternative Flows

***Step 2.1 Request Has No Attached Ring Design***

1. The system shows that no estimated price is available.
2. The use case continues at step 3.

***Step 2.2 Manager Rejected the Earlier Quote***

1. The system shows the Manager's rejection reason.
2. The use case continues at step 3 for a new quote version.

***Step 7.1 Amount or Payment Period Is Invalid***

1. The system informs the Staff member of the invalid value (MSG277).
2. The use case continues at step 3.

***Step 9.1 Staff Cancels the Confirmation***

1. The Staff member cancels the confirmation dialog.
2. The use case continues at step 3.

***Step 10.1 Request Is Not Waiting for Review***

1. The system refuses the quote because the request can no longer be decided (MSG275).
2. The use case ends without a quote.

***Step 10.2 Request Version Has Changed***

1. The system informs the Staff member that the request has changed (MSG03).
2. The use case continues at step 1.

***Step 10.3 Actor Is Not Staff***

1. The system refuses the quote (MSG01).
2. The use case ends without a quote.

#### Postconditions

- The new quote is the latest quote version of the design request.
- The quote waits for the Manager's decision in UC-62 Approve Custom Order Quote.
- The Member does not see the price, and no custom order exists before the Manager approves it.

#### Business Rule

BR-06, BR-150
