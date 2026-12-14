### 3.13 UC-52 Configure Booking Settings

#### UC Name

UC-52 Configure Booking Settings

#### Primary Actors

Manager

#### Secondary Actors

None

#### Description

As a Manager, I want to set the booking time limits and the deposit of each ticket so that workshop sales follow the current business policy.

#### Preconditions

- The actor is signed in as an active Manager.

#### Normal Flow

***Configure Booking Settings***

1. The Manager opens Booking Settings.
2. The system shows the values in force and the allowed range of each setting.
3. The Manager enters the latest booking time after the session start, from 0 to 120 minutes.
4. The Manager enters the furthest booking in advance, from 1 to 90 days.
5. The Manager enters the deposit per ticket, from 5,000 to 10,000,000 VND.
6. The Manager selects Save settings.
7. The system checks every value and that no one else changed the settings.
8. The system saves the settings and records each changed value with the Manager and time in the audit log.
9. The system confirms that the booking settings have been saved (MSG252).

#### Alternative Flows

***Step 7.1 A Value Is Outside Its Range***

1. The system shows the allowed range under the field (MSG08).
2. The use case continues at step 3.

***Step 7.2 Settings Were Changed by Another Manager***

1. The system informs the Manager and shows the values now in force (MSG03).
2. The system keeps the values that the Manager typed.
3. The use case continues at step 3.

***Step 7.3 Actor Is Not a Manager***

1. The system refuses the change (MSG01).
2. The system records the denied attempt.
3. The use case ends without a change.

#### Postconditions

- The new values apply to every package and branch for later bookings.
- Existing tickets, payments and refunds keep their recorded amounts.

#### Business Rule

BR-01, BR-02
