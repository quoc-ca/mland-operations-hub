### 12.4 UC-53 Configure Workshop Recommendation

#### UC Name

UC-53 Configure Workshop Recommendation

#### Primary Actors

Manager

#### Secondary Actors

None

#### Description

As a Manager, I want to choose the workshop package recommended for each difficulty level so that a Member receives a suitable suggestion for the ring design.

#### Preconditions

- The Manager is signed in with an active account.
- At least one workshop package is published.

#### Normal Flow

***Map Difficulty Levels to Workshop Packages***

1. The Manager opens the recommended workshop panel on the ring model page.
2. The system shows the package now mapped to each of Easy, Medium, Hard and Very hard.
3. The Manager selects one published package for each level.
4. The Manager selects Save.
5. The system warns that the change affects all saved designs at once and asks for confirmation (MSG462).
6. The Manager confirms.
7. The system checks that all four levels have a published package.
8. The system saves the mapping and records the Manager, the time and the old and new packages in the audit log.
9. The system confirms the update (MSG463).

#### Alternative Flows

***Step 2.1 A Mapped Package Is No Longer Published***

1. The system marks the level whose package is no longer published and asks for another package.
2. The use case continues at step 3.

***Step 6.1 Manager Does Not Confirm***

1. The system saves nothing and keeps the selected packages on the screen.
2. The use case continues at step 3.

***Step 7.1 A Level Has No Published Package***

1. The system refuses the mapping and shows the level that needs a published package (MSG08).
2. The use case continues at step 3.

#### Postconditions

- Each of Easy, Medium, Hard and Very hard has exactly one recommended package; Too risky has none.
- The next time a saved design is opened, it shows the new recommendation; its price, score and level stay unchanged.

#### Business Rule

BR-223, BR-239, BR-240
