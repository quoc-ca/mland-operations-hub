### 8.7 UC-41 Fulfil Custom Order

#### UC Name

UC-41 Fulfil Custom Order

#### Primary Actors

Staff, Manager

#### Secondary Actors

Mail Gateway (SMTP)

#### Description

As a Staff member or Manager, I want to record the production and handover of a fully paid custom order so that the Member can follow it until completion.

#### Preconditions

- The actor is signed in with an active Staff or Manager account.
- The custom order has been paid in full.

#### Normal Flow

***Fulfil Custom Order***

1. The actor opens the custom orders page.
2. The system lists the custom orders in stage tabs, from Preparing production to Completed.
3. The actor opens a paid order under Preparing production.
4. The system shows the order reference, Member, design reference, quote and receiving method.
5. The actor selects Start crafting.
6. The system asks the actor to confirm the status change (MSG292).
7. The actor confirms.
8. The system checks the full payment and that the order is at the previous stage.
9. The system moves the order to In production and emails the Member.
10. The system confirms that the order status has been changed (MSG293).

#### Alternative Flows

***Step 3.1 Production Is Finished***

1. The actor opens an order under In production.
2. The actor selects Finish crafting & ready for handover and confirms the change.
3. The system marks production as completed.
4. The system moves a delivery order to Ready for fulfilment and a pickup order to Ready for pickup.
5. The use case continues at step 10.

***Step 3.2 Member Picks Up the Ring***

1. The actor of the order's branch opens an order under Ready for pickup, which has no pickup deadline.
2. The actor hands over the ring and selects Confirm customer pickup.
3. The system moves the order to Completed and records the pickup.
4. The use case ends.

***Step 3.3 Actor Searches Orders***

1. The actor enters an order reference, a design request reference, a customer name, an email or a description.
2. The system shows only the matching orders.
3. The use case continues at step 3.

***Step 3.4 Orders Cannot Be Loaded***

1. The system informs the actor that the data could not be loaded (MSG05).
2. The use case ends.

***Step 3.5 Ring Is Delivered in the Inner City***

1. The actor of the order's branch opens an order under Ready for fulfilment.
2. The actor packs the ring and selects Packed (awaiting shipper).
3. The system moves the order to Awaiting shipper.
4. The use case continues in UC-74 Record Shipment Delivery.

***Step 7.1 Actor Cancels the Confirmation***

1. The system closes the confirmation without changing the order.
2. The use case continues at step 3.

***Step 8.1 Order Is Not Fully Paid or Not at the Previous Stage***

1. The system refuses the change and states the reason (MSG294).
2. The system keeps the current order status.
3. The use case continues at step 2.

***Step 8.2 Order Is Already at the Requested Stage***

1. The system returns the order unchanged.
2. The use case continues at step 10.

***Step 8.3 Actor Is Not Allowed to Change the Order***

1. The system refuses an actor who is not Staff or Manager (MSG01).
2. The system also refuses packing or pickup recorded by an actor of another branch (MSG01).
3. The use case ends.

#### Postconditions

- The custom order is one stage further, up to Completed.
- The production and fulfilment statuses follow the new stage.
- The Member sees the new stage of the order.

#### Business Rule

BR-07, BR-165
