### 12.1 UC-17 Configure Workshop Ring

#### UC Name

UC-17 Configure Workshop Ring

#### Primary Actors

Member

#### Secondary Actors

None

#### Description

As a Member, I want to configure a workshop ring from a suggested model or a blank design and save it so that I receive an estimate and an advisory workshop recommendation.

#### Preconditions

- The Member is signed in with an active account.
- The ring options catalogue has active options with published difficulty scores.

#### Normal Flow

***Configure Workshop Ring***

1. The Member opens the ring design page.
2. The system shows the suggested 2D and 3D ring models, the blank 2D design and the 3D design.
3. The Member selects a suggested ring model.
4. The system opens the matching 2D or 3D configurator with the model's default material, shape, gemstones and attachments.
5. The Member selects the material, shape, ring size and band dimensions.
6. The Member adds gemstones and attachments with their placements.
7. The Member adds text, symbol or laser-image engravings.
8. The system updates the local preview and the indicative estimate.
9. The Member requests to save and evaluate the design.
10. The system validates the options and the configuration limits.
11. The system calculates the estimated price, difficulty score and level under the effective policy.
12. The system saves a new immutable design version with its rules version.
13. The system finds the published workshop package that the Manager mapped to the difficulty level.
14. The system shows the saved version, its summary and the recommended workshop (MSG382).

#### Alternative Flows

***Step 1.1 Member Edits a Saved Design***

1. The Member opens one of their saved designs.
2. The system loads the latest version into the configurator of its own mode, 2D or 3D.
3. The use case continues at step 5.

***Step 1.2 Saved Design Belongs to Another Member***

1. The system informs the Member that they do not have permission to open the design (MSG01).
2. The use case ends.

***Step 2.1 Options Cannot Be Loaded***

1. The system informs the actor that the data could not be loaded (MSG05).
2. The use case ends.

***Step 3.1 Member Starts From a Blank Design***

1. The Member selects the blank design.
2. The system shows the configurator with default Silver 925, a classic round shape, size 8 and no components.
3. The use case continues at step 5.

***Step 3.2 Member Starts a 3D Design***

1. The Member selects the 3D design.
2. The system opens the 3D configurator.
3. The Member divides the band into 1 to 8 segments and sets the width, thickness, profile and texture of each.
4. The use case continues at step 5.

***Step 5.1 Option Is Waiting for a Difficulty Score***

1. The system shows the option as disabled with the reason (MSG383).
2. The use case continues at step 5.

***Step 6.1 Gemstone Limit Is Reached***

1. The system informs the Member that the gemstone limit is reached (MSG384).
2. The system blocks adding further gemstones.
3. The use case continues at step 6.

***Step 6.2 Gemstones Are Too Close in 3D***

1. The system stops a gemstone from being placed within 5.0 mm of another gemstone (MSG455).
2. The use case continues at step 6.

***Step 7.1 Engraving Limit Is Reached***

1. The system informs the Member that the engraving limit is reached (MSG385).
2. The system blocks adding further engravings.
3. The use case continues at step 7.

***Step 7.2 Outer-Band Engraving With Gemstones in 2D***

1. The system informs the Member that outer-band engraving is not possible with gemstones (MSG386).
2. The use case continues at step 7.

***Step 7.3 Outer-Band Engraving With Gemstones in 3D***

1. The system accepts the engraving only when it stays at least 5.0 mm from every gemstone.
2. The use case continues at step 7.

***Step 9.1 Guest Requests to Save***

1. The Guest has changed the parameters in a local, unsaved preview.
2. The system opens the sign-in page with a return link to the configurator.
3. The system sends no design request and saves nothing.
4. The use case ends.

***Step 9.2 Member Has Not Verified the Email***

1. The system asks the Member to verify the email first (MSG254).
2. The system keeps the local preview and saves nothing.
3. The use case ends.

***Step 10.1 Option Is Invalid or a Limit Is Exceeded***

1. The system informs the Member that options are invalid or unavailable, with the reasons (MSG387).
2. The system creates no design version.
3. The use case continues at step 5.

***Step 10.2 Design Is Archived***

1. The system informs the Member that the design cannot be changed (MSG388).
2. The system creates no design version.
3. The use case ends.

***Step 11.1 Rule Evaluation Is Unavailable***

1. The system informs the Member that rule evaluation is temporarily unavailable (MSG389).
2. The system keeps the Member's form.
3. The use case continues at step 9.

***Step 11.2 Estimated Weight Is Above 3 Grams***

1. The system adds an advisory surcharge of 120,000 VND for each extra gram.
2. The use case continues at step 12.

***Step 12.1 Design Was Changed Meanwhile***

1. The system informs the Member that the design was changed by someone else (MSG03).
2. The system reloads the latest version.
3. The use case continues at step 5.

***Step 13.1 Design Is Too Risky***

1. The system recommends no workshop and explains the consultation or custom-design path (MSG390).
2. The system keeps general workshop discovery available.
3. The use case continues at step 14.

***Step 13.2 No Package Is Available for the Level***

1. The system finds no mapped package, or the mapped package is unpublished.
2. The system informs the Member that no workshop package is available for this level (MSG391).
3. The system offers consultation and general workshop discovery.
4. The use case continues at step 14.

#### Postconditions

- A new immutable version of the Member's design is saved with its estimate, score, level and rules version.
- Earlier versions keep their original evaluation.
- No booking, ticket, payment, quote or custom order is created or changed.

#### Business Rule

BR-235, BR-236, BR-237, BR-238, BR-239, BR-240
