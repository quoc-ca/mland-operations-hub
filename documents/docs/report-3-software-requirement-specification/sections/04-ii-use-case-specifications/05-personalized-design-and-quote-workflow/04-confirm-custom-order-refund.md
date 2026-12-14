### 5.4 UC-76 Confirm Custom Order Refund

#### UC Name

UC-76 Confirm Custom Order Refund

#### Primary Actors

Manager

#### Secondary Actors

None

#### Description

As a Manager, I want to record each custom-order refund that I made on the VNPay merchant portal so that the Member can see that the money was returned.

#### Preconditions

- The actor is signed in as an active Manager of the order's branch.
- The system has created a refund request for a paid custom order.

#### Normal Flow

***Confirm Custom Order Refund***

1. The Manager opens the custom order refunds page.
2. The system lists the requests under Awaiting refund with the order, the reason, the amount and the original payment.
3. The Manager refunds the amount on the VNPay merchant portal, outside the system.
4. The Manager enters the refund transaction code and selects Confirm refunded.
5. The system checks the code and that the order belongs to one of the Manager's branches.
6. The system records the code, the Manager and the time, and marks the request as refunded.
7. The system confirms that the refund has been recorded (MSG446).

#### Alternative Flows

***Step 2.1 Manager Views Other Refunds***

1. The Manager selects the Refunded or All tab.
2. The system shows the matching refunds with their transaction codes.
3. The use case continues at step 2.

***Step 2.2 Refunds Cannot Be Loaded***

1. The system informs the Manager that the data could not be loaded (MSG05).
2. The use case ends.

***Step 5.1 Refund Transaction Code Is Missing or Invalid***

1. The system asks for a valid refund transaction code (MSG443).
2. The use case continues at step 4.

***Step 5.2 Actor Is Not a Manager of the Branch***

1. The system refuses the confirmation (MSG01).
2. The use case ends.

***Step 6.1 Refund Was Already Recorded***

1. The system keeps the first recorded refund unchanged.
2. The use case ends.

#### Postconditions

- The refund request is recorded as refunded once, with its transaction code, Manager and time.
- The Member sees the refund status in the custom order details.

#### Business Rule

BR-170, BR-257, BR-258
