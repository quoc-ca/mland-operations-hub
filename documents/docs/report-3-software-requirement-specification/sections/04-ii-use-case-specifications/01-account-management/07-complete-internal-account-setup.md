### 1.7 UC-37 Complete Internal Account Setup

#### UC Name

UC-37 Complete Internal Account Setup

#### Primary Actors

Staff, Manager

#### Secondary Actors

SSO Provider (Firebase Authentication)

#### Description

As an invited Staff member or Manager, I want to set up my sign-in method from the invitation email so that my account becomes active.

#### Preconditions

- An Admin has created the account, and it is in Pending setup.
- The actor has the current invitation link, which is less than 48 hours old.
- The account has an active Workshop Location assignment.

#### Normal Flow

***Set a Password***

1. The actor opens the setup link in the invitation email.
2. The system checks that the link is current, unused and not expired.
3. The system shows the invited email, the granted role and the two setup methods.
4. The actor enters a new password and its confirmation.
5. The actor submits the setup.
6. The system checks the password length and the matching confirmation.
7. The system saves the password in Firebase Authentication and signs the actor in.
8. The system checks that the signed-in identity matches the invitation.
9. The system marks the invitation as used and sets the account to Active.
10. The system records the completed setup in the account audit.
11. The system opens the landing page of the actor's role, confirming the setup.

#### Alternative Flows

***Step 2.1 Invitation Link Is Not Usable***

1. The system informs the actor that the link is missing, expired, used or replaced (MSG255).
2. The system offers a link to the Sign In page.
3. The use case ends with the account still in Pending setup.

***Step 2.2 Identity Service Is Unavailable***

1. The system informs the actor that the setup cannot be verified now (MSG255).
2. The use case ends without using the invitation.

***Step 4.1 The Actor Links a Google Account***

1. The actor selects Link Google.
2. The system takes the actor to the Google sign-in page through Firebase Authentication.
3. The actor signs in with the Google account of the invited email and returns to the system.
4. The system checks that the linked Google account uses the invited email.
5. The use case continues at step 8.

***Step 6.1 Password Input Is Invalid***

1. The system shows the password error above the form (MSG256).
2. The use case continues at step 4.

***Step 8.1 Identity Does Not Match the Invitation***

1. The system refuses the setup (MSG256).
2. The use case ends with the account still in Pending setup.

***Step 8.2 Setup Takes Longer Than 15 Minutes***

1. The system refuses the setup because its setup session has expired (MSG256).
2. The actor opens the invitation link again.
3. The use case continues at step 2.

***Step 8.3 Location Assignment Is No Longer Active***

1. The system refuses the setup because the account has no active location (MSG256).
2. The use case ends with the account still in Pending setup.

#### Postconditions

- The account is Active with the role and location scope set by the Admin.
- The invitation link cannot be used again.
- The platform stores no password and no raw setup link.

#### Business Rule

BR-41, BR-44, BR-51, BR-52, BR-57
