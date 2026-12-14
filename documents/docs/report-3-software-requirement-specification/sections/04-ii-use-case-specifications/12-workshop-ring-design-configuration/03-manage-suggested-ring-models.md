### 12.3 UC-59 Manage Suggested Ring Models

#### UC Name

UC-59 Manage Suggested Ring Models

#### Primary Actors

Manager

#### Secondary Actors

Cloud Storage Service (Cloudinary)

#### Description

As a Manager, I want to create, edit, show, hide and delete suggested 2D and 3D ring models so that customers can start a ring design from a valid example.

#### Preconditions

- The Manager is signed in with an active account.
- An effective ring difficulty policy exists.

#### Normal Flow

***Create Ring Model***

1. The Manager opens the ring model page.
2. The system shows the 2D and 3D models with their status, difficulty and reference price.
3. The Manager selects the 2D or 3D tab and starts a new model.
4. The system opens the matching configurator with size 8, thickness 1.8 mm and width 3.5 mm locked.
5. The Manager enters the model code, name and description.
6. The Manager selects the material, band shape, default gemstones and attachments.
7. The Manager uploads the model image.
8. The Manager marks the model as active and saves it.
9. The system checks the model code and the configuration limits.
10. The system calculates the reference price, difficulty score and level under the effective policy.
11. The system checks that the model has an image, is fully scored and is not too risky.
12. The system saves the model and records an audit entry.
13. The system confirms the change and shows the model in the list (MSG456).

#### Alternative Flows

***Step 3.1 Manager Edits an Existing Model***

1. The Manager selects Edit on a model.
2. The system locks the model for this Manager and shows the lock to other Managers at once.
3. The system saves the draft every 30 seconds; customers still see the last saved version.
4. The Manager changes any field except the model code and the 2D or 3D mode, then saves.
5. The system releases the lock after the save.
6. The use case continues at step 9.

***Step 3.2 Model Is Being Edited by Another Manager***

1. The system shows who holds the lock and refuses the edit or deletion (MSG457).
2. The use case continues at step 2.

***Step 3.3 Manager Cancels the Edit***

1. The system discards the draft and releases the lock.
2. The use case continues at step 2.

***Step 3.4 Manager Hides a Model***

1. The Manager edits the model, clears the active mark and saves.
2. The system removes the model from the customer suggestions and keeps saved customer designs.
3. The use case continues at step 12.

***Step 3.5 Manager Deletes a Model***

1. The Manager selects permanent deletion and confirms it (MSG458).
2. The system checks that no saved customer design uses the model.
3. The system deletes the model and its unused image, and records an audit entry.
4. The use case ends.

***Step 3.5.2 A Customer Design Uses the Model***

1. The system refuses the deletion and advises hiding the model instead (MSG459).
2. The use case continues at step 2.

***Step 6.1 Manager Configures a 3D Model***

1. The Manager divides the band into 1 to 8 segments and sets the profile and texture of each.
2. The Manager places gemstones at least 5.0 mm apart.
3. The use case continues at step 8.

***Step 8.1 Manager Saves the Model as Inactive***

1. The Manager saves the model without the active mark.
2. The system accepts a missing image, an unscored option or a too-risky score.
3. The use case continues at step 12.

***Step 8.2 Image of a 3D Model***

1. The system captures the 3D preview and stores it as the model image.
2. The use case continues at step 9.

***Step 8.3 3D Image Cannot Be Captured or Stored***

1. The system refuses to save the model as active.
2. The system lets the Manager save it as inactive and shows a warning (MSG460).
3. The use case continues at step 8.

***Step 9.1 Model Code Already Exists***

1. The system rejects the duplicate model code (MSG08).
2. The use case continues at step 5.

***Step 9.2 Configuration Is Invalid***

1. The system informs the Manager of the invalid options or exceeded limits (MSG387).
2. The use case continues at step 6.

***Step 11.1 Model Cannot Be Activated***

1. The system states the reason: no image, an inactive or unscored option, or a too-risky score (MSG461).
2. The system keeps the entered values.
3. The use case continues at step 6.

#### Postconditions

- An active model appears in the customer suggestions of its 2D or 3D mode.
- Saved customer designs do not change when their source model is edited or hidden.
- Each create, edit, lock, hide and delete action has an audit record.

#### Business Rule

BR-259, BR-260, BR-261, BR-262
