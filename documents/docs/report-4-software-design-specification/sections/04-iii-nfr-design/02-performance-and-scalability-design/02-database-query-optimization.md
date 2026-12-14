### 2.2 Database Query Optimization

::: {.docx-table width="100%" columns="24%,76%" repeat-header="false"}

|Technique|Design Decision|
|---|---|
|Indexes|Composite indexes on frequent filters, such as booking groups by status and hold expiry, and retail orders by branch and payment time|
|Pagination|Spring Data `Pageable` for list screens; cursor pagination for point and audit history|
|Fetch strategy|Entity graphs and fetch joins load carts and retail orders with their lines in one query|
|Row locks|Pessimistic locks on stock, seats, vouchers, points and payments while they are changed|
|Optimistic locking|Version column on records edited on management screens|
|Summary queries|Manager dashboard totals calculated in SQL through JDBC|

:::
