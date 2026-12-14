### 12.2 UC-77 Manage Own Ring Designs

#### UC Name

UC-77 Manage Own Ring Designs

#### Primary Actors

Member

#### Secondary Actors

None

#### Description

As a Member, I want to view, continue, archive and restore my saved ring designs so that I can return to an idea later.

#### Preconditions

- The Member is signed in with an active account.

#### Normal Flow

***View and Continue a Saved Design***

1. The Member opens My Ring Designs.
2. The system shows the Member's own designs that are not archived, with image, price and difficulty level.
3. The Member selects a design.
4. The system shows the saved configuration, estimated price, difficulty level and the workshop now recommended for that level.
5. The Member selects to continue editing.
6. The system opens the design in the 2D or 3D configurator in which it was created.

#### Alternative Flows

***Step 2.1 The Member Has No Saved Design***

1. The system shows an empty list with a link to the ring configurator.
2. The use case ends.

***Step 2.2 Designs Cannot Be Loaded***

1. The system informs the Member that the data could not be loaded (MSG05).
2. The use case ends.

***Step 3.1 The Member Deletes a Design***

1. The Member selects Delete on a design and confirms.
2. The system checks that the Member owns the design and has a verified email.
3. The system archives the design, keeps its versions and removes it from the default list.
4. The use case ends.

***Step 3.2 The Member Restores a Design***

1. The Member selects to show archived designs and selects Restore on one of them.
2. The system checks that the Member owns the design and has a verified email.
3. The system returns the design to the default list.
4. The use case ends.

***Step 3.3 Member Email Is Not Verified***

1. The system refuses to archive or restore the design and asks the Member to verify the email (MSG254).
2. The use case ends without a change.

***Step 4.1 No Workshop Is Available for the Level***

1. The system shows the saved design without a recommended package (MSG390, MSG391).
2. The system keeps the links to all workshops and to consultation.
3. The use case continues at step 5.

#### Postconditions

- An archived design is kept with all its versions and cannot be changed until it is restored.
- No booking, payment or design request changes.

#### Business Rule

BR-235, BR-236, BR-239, BR-240
