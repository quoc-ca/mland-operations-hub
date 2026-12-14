### 2.1 Caching Strategy

::: {.docx-table width="100%" columns="24%,24%,12%,24%,16%" repeat-header="false"}

|What is Cached|Cache Location|TTL|Invalidation Trigger|NFR|
|---|---|---|---|---|
|Homepage banner content|Browser local storage, key `mland:homepage-banner:v1`|24 hours|Expiry, or a banner image that fails to load|Page load time|
|Homepage banner images|Browser HTTP cache|7 days|New image address|Page load time|
|Suggested ring model images|Browser HTTP cache|7 days|New image address|Page load time|
|Menu badge counts of Staff and Managers|Browser memory|30 seconds|Refresh every 60 seconds; sign-out|Page load time|

:::
