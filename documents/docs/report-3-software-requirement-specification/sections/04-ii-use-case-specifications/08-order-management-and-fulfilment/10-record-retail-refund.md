### 8.10 UC-75 Record Retail Refund

#### UC Name

UC-75 Record Retail Refund

#### Primary Actors

Manager

#### Secondary Actors

None

#### Description

As a Manager, I want to record each retail refund that I made on the VNPay merchant portal so that the Member and the branch can see that the money was returned.

#### Preconditions

- The actor is signed in as an active Manager of the order's branch.
- The system has created a refund request for a paid retail order.

#### Normal Flow

***Record a Refund***

1. The Manager opens the retail refunds page.
2. The system shows the requests under Awaiting refund with order code, branch, reason, amount and original VNPay transaction.
3. The Manager refunds the amount on the VNPay merchant portal, outside the system.
4. The Manager enters the refund transaction code and selects Confirm refunded.
5. The system checks the format of the code.
6. The system asks the Manager to confirm the amount, the order and the code (MSG449).
7. The Manager confirms.
8. The system checks that the order belongs to one of the Manager's branches.
9. The system records the code, the Manager and the time, and moves the request to Refunded.
10. The system confirms that the refund is recorded (MSG450).

#### Alternative Flows

***Step 2.1 No Refund to Show***

1. The system informs the Manager that the tab has no refund (MSG452).
2. The use case ends.

***Step 2.2 Refunds Cannot Be Loaded***

1. The system informs the Manager that the data could not be loaded (MSG05).
2. The use case ends.

***Step 2.3 Manager Views Recorded Refunds***

1. The Manager selects the Refunded tab.
2. The system shows each refund with its transaction code, Manager and time.
3. The use case ends.

***Step 5.1 Refund Transaction Code Is Invalid***

1. The system asks for a valid refund transaction code (MSG451).
2. The use case continues at step 4.

***Step 7.1 Manager Does Not Confirm***

1. The system records nothing.
2. The use case continues at step 4.

***Step 8.1 Order Belongs to Another Branch***

1. The system refuses the action (MSG01).
2. The use case ends.

***Step 9.1 Refund Was Already Recorded***

1. The system keeps the first recorded refund unchanged.
2. The use case ends.

#### Postconditions

- The refund request is recorded as refunded once, with its transaction code, Manager and time.
- The Member sees the refund status and the transaction code in the order details.

#### Business Rule

BR-37, BR-161, BR-163, BR-170, BR-254, BR-255
