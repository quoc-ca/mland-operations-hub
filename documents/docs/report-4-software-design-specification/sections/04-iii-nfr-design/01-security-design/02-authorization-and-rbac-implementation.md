### 1.2 Authorization & RBAC Implementation

::: {.docx-table width="100%" columns="25%,75%" repeat-header="false"}

|Aspect|Decision|
|---|---|
|RBAC implementation|Spring Security admits the listed public endpoints and requires authentication for all other `/api/**` requests. The service layer then checks the role allowed for each action.|
|Roles|One fixed role for each account: `MEMBER`, `STAFF`, `MANAGER` or `ADMIN`|
|Role hierarchy|None. Each action lists its allowed roles, so an Admin does not inherit the rights of a Manager.|
|Record ownership|A Member can access only their own records. The owner is taken from the verified account, not from the request.|
|Branch scope|Staff act only in their assigned branches. A Manager can act in all branches.|
|Audit|Sensitive actions and denials record the actor, action, target, result and time.|

:::
