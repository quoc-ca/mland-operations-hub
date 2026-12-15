# IV. Other Design Specifications

## 1. System Integrations

::: {.docx-table width="100%" columns="15%,27%,16%,42%" repeat-header="false"}

|External System|Authentication|Timeout|Failure Handling|
|---|---|---|---|
|Firebase|Service account of the Firebase Admin SDK|SDK default|A request whose token cannot be verified is refused.|
|VNPay|HMAC-SHA512 signature on every request and result|5 seconds to connect, 10 seconds to read|The payment stays pending. A scheduled job queries the status again with QueryDR.|
|GHTK|API token for outgoing calls; secret in the webhook address for incoming calls|5 seconds; 15 seconds to create or cancel a shipment|The shipment keeps its last status. A job that runs every 5 minutes reads the status again.|
|Google Gemini|API key|15 seconds|The chat shows that the assistant is unavailable. No business data changes.|
|Cloudinary|API key and secret; signed links to read files|SDK default to upload; 10 seconds to connect and 30 seconds to read a file|The upload is refused and the user can retry.|
|SMTP|User name and password over STARTTLS|Mail server default|The email is retried automatically. The completed business action is kept.|

:::

## 2. Ring Difficulty Evaluation Algorithm

1. Load the ring difficulty policy in effect. It holds the score of each option, the bonuses and four thresholds.
2. Add the score of the selected material.
3. For a 2D design, add the score of the shape. For a 3D design, add the highest profile and texture score among the ring sections, then a bonus for each additional different section.
4. Add the score of each stone and attachment multiplied by its quantity.
5. Add the engraving bonus, and the custom image bonus for each engraved image.
6. Round the total to four decimals, half up.
7. Compare the total with the thresholds to get the level: Easy, Medium, Hard, Very Hard or Too Risky.
8. For Too Risky, recommend no package and suggest consultation or a custom design request.
9. For the other levels, return the published workshop package that the Manager mapped to the level. Without such a package, direct the Member to the workshop list.
