### 1.3 Data Protection

::: {.docx-table width="100%" columns="20%,32%,14%,34%" repeat-header="false"}

|Data Category|At Rest|In Transit|Notes|
|---|---|---|---|
|Passwords|Not stored; kept by Firebase|TLS|Never logged; never returned in API responses|
|Payment data|Payment references, amounts and results only; no card data|TLS|VNPay collects the card data|
|API keys (external)|Environment variables|TLS|Never in source code; never logged|
|Refund bank accounts|AES-256-GCM encryption|TLS|Full number readable only by a Manager processing the refund|
|Profiles and addresses|MySQL|TLS|Readable only by the Member and permitted Staff and Managers|
|Images and receipts|Cloudinary authenticated files|TLS|Read by the backend with signed links; refund receipt images deleted after 5 years|
|Invitation and booking links|Digest of the link secret|TLS|Expired or revoked booking links are removed from stored emails|
|Notification data|MySQL|TLS|Personal data in sent emails removed after 90 days|
|AI chat text|MySQL|TLS|Deleted after 30 days|

:::
