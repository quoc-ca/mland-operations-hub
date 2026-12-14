### 2.7 UC-58 Manage Homepage Banners

#### UC Name

UC-58 Manage Homepage Banners

#### Primary Actors

Manager

#### Secondary Actors

Cloud Storage Service (Cloudinary)

#### Description

As a Manager, I want to prepare, preview and publish the banner slides of the home page so that visitors see Mland's current workshops, products and offers.

#### Preconditions

- The actor is signed in with an active Manager account.
- The actor uses a tablet or a laptop.

#### Normal Flow

***Create and Publish a Banner Set***

1. The Manager opens the Homepage Banners screen.
2. The system shows the published banner set and any saved draft.
3. The Manager selects Create banner.
4. The system opens the editor with an empty slide list.
5. The Manager adds a slide and uploads its background image.
6. The system checks the image and stores it in Cloudinary.
7. The Manager sets the overlay darkness and places the content blocks on the grid.
8. The Manager enters the Vietnamese and English text and chooses the button destinations.
9. The system previews the slide for a laptop, a tablet and a phone.
10. The Manager selects Publish.
11. The system checks every slide of the set.
12. The system replaces the published banner set, releases the draft and records an audit entry.
13. The system confirms that the banners have been published (MSG419).

#### Alternative Flows

***Step 1.1 Actor Is Not a Manager***

1. The system refuses access without showing any draft (MSG01).
2. The use case ends.

***Step 1.2 Screen Is Too Small***

1. The system shows that editing needs a tablet or a laptop (MSG427).
2. The use case ends.

***Step 2.1 Another Manager Holds the Draft***

1. The system names the Manager who holds the draft and opens the screen as read-only (MSG422).
2. The use case ends after viewing the banners.

***Step 2.2 Banners Cannot Be Loaded***

1. The system informs the Manager that the data could not be loaded (MSG05).
2. The Manager requests to try again.
3. The use case continues at step 2.

***Step 2.3 A Button Destination Is No Longer Available***

1. The system names the slide whose product or workshop package is no longer published (MSG428).
2. The system hides that button on the home page.
3. The use case continues at step 3.

***Step 3.1 Manager Resumes the Saved Draft***

1. The Manager selects to continue editing the draft.
2. The system opens the editor with the saved slides.
3. The use case continues at step 5.

***Step 3.2 Manager Discards the Saved Draft***

1. The Manager selects Discard draft.
2. The system asks the Manager to confirm (MSG420).
3. The Manager confirms the request.
4. The system deletes the draft, releases the lock and keeps the published banner set (MSG421).
5. The use case ends.

***Step 5.1 Banner Set Already Has Five Slides***

1. The system adds no slide and shows the slide limit (MSG425).
2. The use case continues at step 7.

***Step 6.1 Image Is Rejected or Cannot Be Stored***

1. The system informs the Manager that the upload failed and keeps the previous image (MSG426).
2. The use case continues at step 5.

***Step 7.1 Block Area Is Invalid***

1. The system refuses an area that is not a rectangle or overlaps another block (MSG424).
2. The use case continues at step 7.

***Step 8.1 Manager Moves or Deletes a Slide***

1. The Manager moves a slide up or down, or deletes it.
2. The system updates the slide order.
3. The system refuses to delete the only active slide (MSG425).
4. The use case continues at step 9.

***Step 10.1 Manager Saves the Draft***

1. The Manager selects Save.
2. The system saves the slides as the single draft and locks it to the Manager.
3. The system confirms that the draft has been saved (MSG418).
4. The use case ends without changing the home page.

***Step 10.2 Manager Cancels the Editing***

1. The system asks the Manager to confirm when there are unsaved changes (MSG420).
2. The system discards the Manager's draft and closes the editor.
3. The use case ends with the published banner set unchanged.

***Step 11.1 Slide Is Not Ready to Publish***

1. The system names the slide and the unmet condition, such as a missing image or English text (MSG424).
2. The system keeps the published banner set unchanged.
3. The use case continues at step 5.

***Step 11.2 Content Does Not Fit the Screen***

1. The system marks the device on which the content overflows and disables Publish (MSG429).
2. The use case continues at step 7.

***Step 12.1 Draft Was Changed or Taken Meanwhile***

1. The system rejects the request and loads the latest state (MSG423).
2. The use case continues at step 2.

#### Postconditions

- The home page shows the published slides in their set order.
- A saved draft is visible only to Managers and does not change the home page.
- No draft remains after a publication or a discard.

#### Business Rule

BR-119, BR-120, BR-121
