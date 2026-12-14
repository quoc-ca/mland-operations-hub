### 2.8 UC-78 Manage Personalized Recommendations

#### UC Name

UC-78 Manage Personalized Recommendations

#### Primary Actors

Member

#### Secondary Actors

None

#### Description

As a Member, I want to decide whether Mland may use my orders, cart and viewed products so that I receive ring suggestions only when I agree.

#### Preconditions

- The Member is signed in with an active account.

#### Normal Flow

***Turn On Personalized Recommendations***

1. The Member signs in without having answered the personalization question.
2. The system explains which data is used and asks for the Member's choice (MSG412).
3. The Member selects Turn on.
4. The system saves the choice and records an audit entry.
5. The Member views products, adds items to the cart or places orders.
6. The system records each viewed product and derives the categories of interest.
7. The Member opens the cart.
8. The system suggests up to eight products that can be bought, each with the reason for the suggestion.
9. The Member opens a suggested product.

#### Alternative Flows

***Step 1.1 Member Changes the Choice in the Profile***

1. The Member opens the Privacy section of the profile.
2. The system shows the current choice.
3. The Member turns personalized recommendations on or off.
4. The system saves the choice and records an audit entry (MSG414).
5. The use case ends.

***Step 1.2 Member Deletes the Viewing History***

1. The Member selects Delete viewing history in the Privacy section.
2. The system asks the Member to confirm (MSG415).
3. The Member confirms the deletion.
4. The system deletes every viewed-product record of the Member and records an audit entry.
5. The system confirms the deletion (MSG416).
6. The use case ends.

***Step 1.3 Privacy Settings Cannot Be Loaded***

1. The system informs the Member that the settings could not be loaded (MSG05).
2. The Member requests to try again.
3. The use case continues at step 1.1.2.

***Step 1.4 Viewing History Cannot Be Deleted***

1. The system informs the Member that the history was not deleted (MSG417).
2. The use case continues at step 1.2.1.

***Step 3.1 Member Declines***

1. The Member selects No, thanks.
2. The system saves the choice as off and does not ask again.
3. The system suggests only best sellers and new arrivals in the cart.
4. The use case ends.

***Step 3.2 Member Closes the Question***

1. The system saves nothing and keeps personalization off.
2. The system asks again at the next sign-in.
3. The use case ends.

***Step 4.1 Choice Cannot Be Saved***

1. The system informs the Member that the choice was not saved and keeps the previous one (MSG413).
2. The use case continues at step 3.

***Step 8.1 Member Has No Personal Data***

1. The system suggests best sellers and then new arrivals.
2. The use case continues at step 9.

***Step 8.2 No Suggestion Is Available***

1. The system hides the suggestion block and keeps the cart usable.
2. The use case ends.

#### Postconditions

- Personal data is used for suggestions only while the Member's choice is on.
- Orders and the cart are never changed by this use case.
- Deleted viewing history cannot be restored.

#### Business Rule

BR-127, BR-129, BR-139
