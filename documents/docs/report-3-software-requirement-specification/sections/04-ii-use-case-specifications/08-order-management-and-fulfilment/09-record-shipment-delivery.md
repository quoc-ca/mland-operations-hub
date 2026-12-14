### 8.9 UC-74 Record Shipment Delivery

#### UC Name

UC-74 Record Shipment Delivery

#### Primary Actors

Staff

#### Secondary Actors

None

#### Description

As a Staff member, I want to take an inner-city delivery of my branch and record each step so that the customer receives the order at the agreed time.

#### Preconditions

- The actor is signed in with an active Staff account assigned to the order's branch.
- A paid order with delivery by the branch has been packed and is in Awaiting a shipper.

#### Normal Flow

***Deliver an Inner-City Order***

1. The Staff member opens the Awaiting a shipper tab of the branch retail orders page.
2. The system shows the packed orders of the branch that wait for a delivery person.
3. The Staff member selects Take delivery on an order.
4. The system asks the Staff member to confirm the new status (MSG290).
5. The Staff member confirms.
6. The system checks the branch, the order version and the phone number in the Staff profile.
7. The system assigns the delivery to the Staff member and moves the order to Awaiting appointment.
8. The Staff member selects Set appointment and enters the date and time slot agreed with the customer.
9. The system checks the appointment and moves the order to Appointment set.
10. The Staff member selects Start delivery and confirms.
11. The system moves the order to Out for delivery.
12. The Staff member confirms that the customer inspected the parcel and signed, then selects Delivered.
13. The system moves the order to Completed and records the delivery with the actor and the time.
14. The system confirms the new order status (MSG291).

#### Alternative Flows

***Step 1.1 Order Is a Custom Order***

1. The Staff member opens the Awaiting shipper tab of the custom orders page.
2. The Staff member records the same delivery steps on the custom order.
3. The system moves the delivered custom order to Completed.
4. The use case ends.

***Step 1.2 GHTK Returns a Parcel***

1. The system has already cancelled the order and requested the refund of its goods amount.
2. The Staff member opens the Awaiting return tab.
3. The Staff member selects Goods received back on the returned order.
4. The system returns the items to the branch stock and records the step.
5. The use case ends.

***Step 2.1 Orders Cannot Be Loaded***

1. The system informs the Staff member that the data could not be loaded (MSG05).
2. The use case ends.

***Step 2.2 No Order to Show***

1. The system informs the Staff member that the tab has no order or none matches the search (MSG298).
2. The use case ends.

***Step 6.1 Staff Profile Has No Phone Number***

1. The system asks the Staff member to add a phone number to the profile (MSG296).
2. The use case ends without assigning the delivery.

***Step 6.2 Order Was Changed by Another User***

1. The system informs the Staff member that the order has changed (MSG03).
2. The use case continues at step 2.

***Step 6.3 Actor May Not Deliver the Order***

1. The system refuses a Manager or a Staff member of another branch (MSG01).
2. The use case ends.

***Step 8.1 Customer Cannot Be Reached***

1. The Staff member selects Delivery failed and the reason.
2. The system records one failed attempt and keeps the order in Awaiting appointment.
3. The use case continues at step 8.

***Step 9.1 Appointment Is Not Allowed***

1. The system informs the Staff member why the date or slot cannot be used (MSG297).
2. The use case continues at step 8.

***Step 10.1 Appointment Changes before Departure***

1. The Staff member selects Customer reschedules or Shop reschedules.
2. The Staff member enters the new date and time slot.
3. The system checks and records the new appointment.
4. The use case continues at step 10.

***Step 10.2 Customer Asks to Change the Appointment a Third Time***

1. The system does not accept a third change by the customer.
2. The Staff member records the request as a failed delivery attempt.
3. The use case continues at step 8, or at step 12.2 when it is the third failed attempt.

***Step 12.1 Delivery Attempt Fails***

1. The Staff member selects Delivery failed and the reason.
2. The system records one failed attempt and moves the order back to Awaiting appointment.
3. The use case continues at step 8.

***Step 12.2 Third Delivery Attempt Fails***

1. The Staff member selects Delivery failed and the reason.
2. The system records the third failed attempt and moves the order to Awaiting return.
3. The system cancels a retail order and requests the refund of its goods amount.
4. The Staff member brings the parcel back and selects Goods received back.
5. The system returns the items of a retail order to the branch stock.
6. The system keeps a custom order at the branch for Member pickup without a refund.
7. The use case ends.

***Step 12.3 Customer Refuses the Parcel after Inspection***

1. The Staff member selects Failed inspection and records what was wrong.
2. The system cancels the order and requests a full refund.
3. The system moves the order to Awaiting return.
4. The Staff member brings the parcel back and selects Goods received back.
5. The system records the returned goods.
6. The use case ends.

#### Postconditions

- The order status, the appointment and each failed attempt are recorded with the actor and the time.
- The Member sees the new status in the order list.
- The Member earns the loyalty points of a retail order when it is delivered.
- A paid order cancelled by this use case has one refund request.
- A cancelled retail order returns the points and voucher that the Member used, as the benefit rules allow.

#### Business Rule

BR-08, BR-18, BR-19, BR-37, BR-163, BR-164, BR-168, BR-169, BR-170, BR-254, BR-257
