### 8.6 UC-40 Prepare Retail Order

#### UC Name

UC-40 Prepare Retail Order

#### Primary Actors

Staff, Manager

#### Secondary Actors

Delivery Provider (GHTK)

#### Description

As a Staff member or Manager, I want to pack a paid retail order of my branch and mark it ready so that the customer, branch Staff or GHTK can take it.

#### Preconditions

- The actor is signed in with an active Staff or Manager account assigned to the order's branch.
- The retail order is paid and is in Preparing.

#### Normal Flow

***Prepare Pickup Order***

1. The actor opens the branch retail orders page.
2. The system shows the paid orders of the actor's branches under Orders to prepare.
3. The actor opens a pickup order to see its items and payment.
4. The actor packs the items.
5. The actor selects Packed and ready.
6. The system checks the role, the branch, the payment and the pickup method of the order.
7. The system records the preparation with the actor and the time.
8. The system moves the order to Awaiting pickup.
9. The system confirms that the order is packed and waits for the customer (MSG81).

#### Alternative Flows

***Step 3.1 Order Uses GHTK Delivery***

1. The actor opens the GHTK order to see its tracking number, recipient and items.
2. The actor packs the parcel.
3. The actor selects Packed and ready.
4. The system asks the actor to confirm the move to Waiting for courier (MSG290).
5. The actor confirms.
6. The system checks the branch and the current shipment version.
7. The system creates the shipment at the Delivery Provider (GHTK) and stores its tracking number.
8. The system moves the shipment to Waiting for courier and records the step in its history.
9. The system confirms the new shipment status (MSG291).
10. The use case ends.

***Step 3.2 Actor Searches Orders***

1. The actor enters an order code, a tracking number or a recipient name.
2. The system shows only the matching orders.
3. The use case continues at step 3.

***Step 3.3 Orders Cannot Be Loaded***

1. The system informs the actor that the data could not be loaded (MSG05).
2. The use case ends.

***Step 3.4 Order Is Delivered by the Branch***

1. The actor packs the parcel and selects Packed and ready.
2. The system asks the actor to confirm the move to Awaiting a shipper (MSG290).
3. The actor confirms.
4. The system checks the branch and the current shipment version.
5. The system moves the order to Awaiting a shipper and confirms the new status (MSG291).
6. The use case ends.

***Step 3.5 GHTK Does Not Accept the Shipment***

1. The system informs the actor that GHTK has not accepted the order and shows the reason (MSG128).
2. The system keeps the order in Preparing.
3. The use case continues at step 3.

***Step 3.6 GHTK Answer Is Unclear***

1. The system informs the actor that it is not yet clear whether GHTK received the order (MSG128).
2. The system keeps the order in Preparing and checks it again with GHTK.
3. The use case continues at step 3.

***Step 6.1 Order Belongs to Another Branch***

1. The system refuses the action (MSG01).
2. The system records nothing.
3. The use case ends.

***Step 6.2 Order Was Already Prepared or Changed***

1. The system informs the actor that the order has changed (MSG03).
2. The system records nothing.
3. The use case continues at step 2.

***Step 7.1 Result Is Not Confirmed***

1. The system informs the actor that the result could not be confirmed (MSG04).
2. The actor selects the same action again.
3. The use case continues at step 6.

#### Postconditions

- A pickup order is in Awaiting pickup, and the Member has 72 hours to collect it.
- A GHTK order has a GHTK tracking number and its shipment is in Waiting for courier.
- A branch-delivery order is in Awaiting a shipper and appears to the Staff of the branch.
- The preparation is recorded once with the actor and the time.

#### Business Rule

BR-08, BR-37, BR-161, BR-163, BR-164
