### 8.11 UC-73 Manage Retail Delivery Zones

#### UC Name

UC-73 Manage Retail Delivery Zones

#### Primary Actors

Manager

#### Secondary Actors

None

#### Description

As a Manager, I want to choose the inner-city wards of my branch so that branch Staff deliver only within a reachable area.

#### Preconditions

- The Manager is signed in with an active account and is assigned to the branch.

#### Normal Flow

***Choose Inner-city Wards***

1. The Manager opens the inner-city delivery area page and selects a branch.
2. The system shows the branch province, the chosen wards and all wards of the province.
3. The Manager searches for a ward by name.
4. The Manager adds or removes wards.
5. The Manager selects Save.
6. The system checks that the Manager is assigned to the branch and that every ward belongs to the branch province.
7. The system replaces the ward list of the branch.
8. The system confirms that the wards are saved (MSG453).

#### Alternative Flows

***Step 2.1 Branch Province Is Not Available***

1. The system explains that no ward can be chosen and that every delivery of the branch goes by GHTK.
2. The use case ends.

***Step 2.2 Some Wards Are Outdated***

1. The system shows how many chosen wards no longer exist in the current administrative directory.
2. The use case continues at step 3.

***Step 3.1 No Ward Matches***

1. The system informs the Manager that no ward matches the name.
2. The use case continues at step 3.

***Step 6.1 Manager Is Not Assigned to the Branch***

1. The system refuses the change (MSG01).
2. The use case ends without a change.

***Step 6.2 The List Was Changed by Another Manager***

1. The system asks the Manager to reload the list and save again (MSG454).
2. The use case continues at step 2.

#### Postconditions

- New checkouts with an address in a chosen ward use branch delivery for 30,000 VND; other addresses use GHTK.
- A branch without chosen wards sends every delivery through GHTK.
- Orders already placed keep their delivery method.

#### Business Rule

BR-08, BR-256
