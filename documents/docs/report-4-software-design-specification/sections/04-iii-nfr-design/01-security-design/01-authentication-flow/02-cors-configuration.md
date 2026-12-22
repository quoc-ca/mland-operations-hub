#### b. CORS Configuration

CORS is required because the React SPA and the Spring Boot API run on different origins.

::: {.docx-table width="100%" columns="14%,30%,22%,17%,17%" repeat-header="false"}

|Environment|Allowed Origins|Allowed Methods|Allow Credentials|Max Age|
|---|---|---|---|---|
|Development|`http://localhost:5173` and the other local front-end ports|GET, POST, PUT, PATCH, DELETE, OPTIONS|No (no cookie is used)|3600 s for workshop operation APIs; browser default for the others|
|Staging|The exact address of the staging front end|GET, POST, PUT, PATCH, DELETE, OPTIONS|No|Same as Development|
|Production|The exact public address of the front end|GET, POST, PUT, PATCH, DELETE, OPTIONS|No|Same as Development|

:::
