### 4.3 UC-39 Review Custom Design Request

#### UC Name

UC-39 Review Custom Design Request

#### Primary Actors

Staff

#### Secondary Actors

Mail Gateway (SMTP)

#### Description

As a Staff member, I want to review a Member's custom design request by hand and record my decision so that the Member knows the next step.

#### Preconditions

- The actor is signed in as Staff and is not the owner of the request.
- The design request is in the Need review status.

#### Normal Flow

***Review Custom Design Request***

1. The Staff member opens the design review queue.
2. The system lists the design requests, newest first, with a status filter.
3. The Staff member selects a design request.
4. The system shows the description, reference images, design snapshot, version and status.
5. The Staff member chooses the Accept decision.
6. The Staff member enters the quote as described in UC-31 Submit Custom Order.
7. The Staff member selects Submit decision.
8. The system asks the Staff member to confirm the decision.
9. The Staff member confirms the decision.
10. The system checks the role, the entered values, the request status and the request version.
11. The system records the decision with the reviewer, role, version and time.
12. The system sends the quote to the Manager and sets the request to Waiting for Manager.
13. The system confirms that the quote has been sent to the Manager (MSG278).

#### Alternative Flows

***Step 4.1 Manager Returned the Request***

1. The system shows the Manager's reason for rejecting the earlier quote.
2. The use case continues at step 5.

***Step 5.1 Staff Rejects the Request***

1. The Staff member chooses the Reject decision and enters the explanation.
2. The Staff member confirms the decision.
3. The system sets the request to Rejected and emails the explanation to the Member.
4. The system confirms that the decision has been recorded (MSG276).
5. The use case ends.

***Step 5.2 Staff Asks for Clarification***

1. The Staff member chooses the Clarification required decision and enters the explanation.
2. The Staff member confirms the decision.
3. The system sets the request to Clarification required and emails the explanation to the Member.
4. The system confirms that the decision has been recorded (MSG276).
5. The use case ends; the Member revises the request in UC-18 Request Custom Ring.

***Step 7.1 Explanation Is Missing or Too Long***

1. The system informs the Staff member that the explanation is invalid (MSG274).
2. The system does not record the decision.
3. The use case continues at step 5.

***Step 7.2 Quote Amount or Payment Period Is Invalid***

1. The system informs the Staff member of the invalid value (MSG277).
2. The use case continues at step 6.

***Step 9.1 Staff Cancels the Confirmation***

1. The Staff member cancels the confirmation dialog.
2. The use case continues at step 5.

***Step 10.1 Request Is Not Waiting for Review***

1. The system informs the Staff member that the request can no longer be decided (MSG275).
2. The system keeps the earlier decision.
3. The use case ends without a new decision.

***Step 10.2 Request Version Has Changed***

1. The system informs the Staff member that the request has changed (MSG03).
2. The system does not record the decision.
3. The use case continues at step 3.

***Step 10.3 Actor Is Not Allowed to Review***

1. The system refuses the decision of a Manager or of the request owner (MSG01).
2. The use case ends without a decision.

#### Postconditions

- The decision is stored with reviewer, role, version, explanation and time.
- The request status and next action follow the decision.
- An accepted design waits for the Manager's decision in UC-62 Approve Custom Order Quote.

#### Business Rule

BR-05, BR-149
