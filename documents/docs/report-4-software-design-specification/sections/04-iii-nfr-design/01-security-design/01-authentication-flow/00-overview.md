### 1.1 Authentication Flow

The system uses stateless authentication with Firebase ID tokens. Users sign in through Firebase with email and password or with Google, and the React SPA sends the ID token as a bearer token. The Spring Security filter chain verifies the token on every protected request, then loads the role and status of the Mland account. Suspended accounts are refused, and accounts pending setup can use only the setup functions.
