#### a. Token Design

::: {.docx-table width="100%" columns="25%,75%" repeat-header="false"}

|Aspect|Design Decision|
|---|---|
|Token format|Firebase ID token: JWT signed by Google with RS256|
|ID token expiry|1 hour, set by Firebase|
|Refresh token|Kept in the browser by the Firebase SDK and used to renew the ID token; never sent to the Mland backend|
|Internal invitation link|Single use, valid for 48 hours; only a SHA-256 digest of the secret is stored|
|Workshop Magic Link|Read-only access to one booking until its last session ends or a Manager revokes it; only the SHA-256 hash of the token is stored|
|Workshop ticket QR|Random ticket reference without personal or payment data; checked by the server at check-in|

:::
