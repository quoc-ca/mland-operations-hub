## 2. Package Diagram

### 2.1 Front-end Package Diagram

{{r4-pd-frontend width=100% align=center}}

The `features` folder has one sub-folder for each business feature, such as `product-management` and `retail-order`. Each sub-folder is divided into the packages `routes`, `ui`, `application`, `domain` and `api`.

#### Package descriptions

::: {.docx-table width="100%" columns="6%,24%,70%" repeat-header="false"}

|No|Package|Description|
|---|---|---|
|01|`app`|Application shell: the root component, the page layout, the router that joins the routes of all features, and the "not found" page. Naming: `App`, `AppLayout`, `router`, and `<Name>Page` for pages.|
|02|`features/routes`|URL paths of the feature and the guard that limits each path to the permitted roles. Small features use one `routes` file instead of a package. Naming: `routes` or `<feature>Routes`.|
|03|`features/ui`|Screens and components of the feature. In some features this package is named `components` or `workspace`. Naming: PascalCase, with the suffix `Page` for screens, `Modal` for dialogs and `Panel` for parts of a screen, for example `CategoriesPage`.|
|04|`features/application`|React hooks that load data, keep the loading and error states, and give the screens ready-to-use data and actions. Account management names this package `hooks`. Naming: `use<Name>`, for example `useBannerStudio`.|
|05|`features/domain`|Rules that run in the browser without React or the network, such as discount calculation and chat message validation. Naming: camelCase with the suffix `Rules` for validation rules, for example `promotionRules`.|
|06|`features/api`|Clients that call the REST endpoints of the feature. Some features name this package `infrastructure`. Naming: `<feature>Api`, for example `designReviewApi`, and `use<Feature>Api` for its hook.|
|07|`workshops`|Customer screens for workshop packages, the booking cart, payment, tickets and booking look-up. Naming: the same as in `features/ui`, for example `WorkshopBookingPage`.|
|08|`workshop-operations`|Staff and Manager screens for packages, sessions, check-in and attendance, with their own API clients. Naming: `<Name>Page` for screens and `<name>Api` for clients, for example `OperationsSessionPage`.|
|09|`workshop-settlement`|Screens for ticket bills, payments, session changes and refunds, with their own API clients. Naming: `<Name>Page` for screens and `<name>Api` for clients, for example `RefundQueuePage`.|
|10|`api`|API clients used by several packages: catalogue, retail and workshop booking. Naming: one file for each business area, for example `workshops`.|
|11|`shared`|Code used by the other packages: `api` (common HTTP client), `auth` (Firebase sign-in, session and route guards), `i18n` (Vietnamese and English texts), `nav` (operations menu), `payment` (payment state during the VNPay step) and `ui` (common components). Naming: PascalCase for components, `use<Name>` for hooks, and `<Name>Guard` or `Require<Name>` for guards.|

:::

### 2.2 Back-end Package Diagram

{{r4-pd-backend width=100% align=center}}

Each business module, such as `features.accountmanagement` and `features.readyringsales`, has its own `controller`, `dto`, `service`, `facade`, `dao` and `entity` packages. The `designreview` and `consultationchat` modules use the names `web`, `application`, `domain` and `infrastructure` instead of `controller`, `service`, `entity` and `dao`. The `configuration` and `common` packages are shared by all modules.

#### Package descriptions

::: {.docx-table width="100%" columns="6%,24%,70%" repeat-header="false"}

|No|Package|Description|
|---|---|---|
|01|`controller`|REST controllers that receive the requests, validate the input and return the responses. It also holds the handlers that turn errors into responses. Naming: `<Name>Controller`, `<Name>ExceptionHandler`.|
|02|`dto`|Data sent and received through the API. Naming: `<Name>Request`, `<Name>Response`, `<Name>Dto`, and `<Name>Dtos` for a group of related records.|
|03|`service`|Business rules, permission checks and transactions. It also holds the scheduled jobs, the adapters to external services and the business exceptions. Naming: `<Name>Service`, `<Name>Scheduler` or `<Name>Job`, `<Provider><Name>Adapter`, `<Name>Exception`.|
|04|`facade`|Interfaces and data that a module offers to other modules, so that they do not use its services, repositories or entities. Naming: `<Name>Facade` with `<Name>FacadeImpl`, `<Name>Port`, and `<Name>Command`, `<Name>Query`, `<Name>Outcome` or `<Name>Snapshot` for the data.|
|05|`dao`|Spring Data JPA repositories that read and write the tables of the module. Naming: `<Entity>Repository`.|
|06|`entity`|JPA entities mapped to database tables, and the enumerations of their states. Some modules name this package `domain`. Naming: singular nouns, for example `RetailOrder`; `<Name>Status`, `<Name>State` or `<Name>Type` for enumerations.|
|07|`configuration`|Application-wide settings: security, Firebase, scheduling and time zone. Naming: `<Name>Configuration`.|
|08|`common`|Correlation ID filter, common error response, and the ports and events shared between modules. Naming: `<Name>Port`, `<Name>Event`.|

:::
