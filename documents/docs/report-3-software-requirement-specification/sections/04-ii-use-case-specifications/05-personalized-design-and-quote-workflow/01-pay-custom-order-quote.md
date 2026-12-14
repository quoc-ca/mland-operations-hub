### 5.1 UC-19 Pay Custom Order Quote

#### UC Name

UC-19 Pay Custom Order Quote

#### Primary Actors

Member

#### Secondary Actors

Payment Gateway (VNPay), Mail Gateway (SMTP)

#### Description

As a Member, I want to choose how I receive my custom ring and pay the approved price in full so that Mland starts making it.

#### Preconditions

- The Member is signed in with a verified email and owns the custom order.
- A Manager has approved the latest quote of the order.
- The payment deadline has not passed.

#### Normal Flow

***Pay Custom Order Quote***

1. The Member opens the custom order in My custom orders.
2. The system shows the design snapshot, the quote amount, the deadline and the payment status.
3. The Member opens the custom order checkout page.
4. The Member chooses inner-city delivery, a saved address and a delivery window.
5. The system checks the address and adds the 30,000 VND delivery fee to the total.
6. The Member selects Pay with VNPay.
7. The system checks ownership, the quote, the deadline, the address and the delivery fee.
8. The system opens a VNPay payment page that expires after 10 minutes or at the payment deadline, whichever is earlier.
9. The Member pays on the VNPay page.
10. The system receives the signed VNPay payment confirmation.
11. The system checks the amount, the currency, the quote and the deadline against the payment attempt.
12. The system marks the custom order as Paid and fixes the receiving method.
13. The system emails the Member, the Staff and the Managers.
14. The system shows the order as paid and preparing for production (MSG445).

#### Alternative Flows

***Step 3.1 Member's Email Is Not Verified***

1. The system asks the Member to verify the email first (MSG254).
2. The use case ends without a payment attempt.

***Step 3.2 Member Cancels the Unpaid Order***

1. The Member selects Cancel order.
2. The system asks the Member to confirm the cancellation (MSG436).
3. The Member confirms.
4. The system marks the custom order as Cancelled.
5. The use case ends.

***Step 4.1 Member Chooses Store Pickup***

1. The Member chooses store pickup and an active branch.
2. The system shows that pickup is free and the ring is kept with no time limit.
3. The use case continues at step 6 with no delivery fee.

***Step 5.1 Address Is Outside the Inner-City Area***

1. The system informs the Member that the address cannot be served (MSG434).
2. The use case continues at step 4.

***Step 7.1 Order Cannot Be Paid***

1. The system informs the Member that the order is already paid or cancelled (MSG282).
2. The use case ends without a payment attempt.

***Step 7.2 Payment Deadline Has Passed***

1. The system cancels the quote and the custom order.
2. The system informs the Member that the deadline has passed (MSG281).
3. The use case ends without a payment attempt.

***Step 7.3 Delivery Fee or Address Has Changed***

1. The system asks the Member to calculate the delivery fee again (MSG435).
2. The use case continues at step 4.

***Step 8.1 VNPay Page Does Not Open***

1. The system informs the Member that the VNPay page did not open (MSG283).
2. The use case continues at step 6.

***Step 9.1 Member Leaves VNPay Without Paying***

1. The system keeps the order waiting for full payment and tells the Member (MSG445).
2. The use case continues at step 3 while the payment deadline has not passed.

***Step 9.2 Member Never Pays Before the Deadline***

1. The system cancels the quote and the custom order automatically when the deadline passes.
2. The use case ends without a payment.

***Step 10.1 Only the VNPay Return Page Is Received***

1. The system does not treat the return page as a payment.
2. The system tells the Member that the payment is being verified (MSG445).
3. The use case continues at step 10 when a signed confirmation arrives.

***Step 11.1 Confirmed Payment Does Not Match the Order***

1. The system keeps the payment for manual review.
2. The system does not mark the custom order as paid.
3. The use case ends without confirming the payment.

***Step 14.1 Member Switches a Delivery Order to Store Pickup***

1. The Member selects the switch to store pickup before the ring leaves the branch.
2. The system asks the Member to confirm the switch (MSG437).
3. The Member confirms.
4. The system changes the order to pickup at the assigned branch with no time limit.
5. The system creates a refund request for the delivery fee when no delivery attempt has failed.
6. The system confirms the switch (MSG438).
7. The use case ends; a Manager confirms the refund.

***Step 14.2 Ring Has Already Left the Branch***

1. The system refuses the switch to store pickup (MSG439).
2. The use case ends with the order unchanged.

#### Postconditions

- The verified payment is linked to the custom order and its quote.
- The custom order is Paid and waits for production.
- The receiving method, the branch and any delivery address are stored with the order.
- A repeated confirmation of the same payment changes nothing.

#### Business Rule

BR-03, BR-04, BR-07, BR-140, BR-152, BR-257
