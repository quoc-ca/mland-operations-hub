#### 15.1.1 Admin Ring Difficulty Policy

![](assets/screens/live/100-admin-ring-difficulty-policy.png)

This screen allows Admins to:

- View the ring difficulty policy in use.
- Edit the scores and thresholds as a draft.
- Preview the impact of the draft on the published ring models.
- Publish the draft as a new version.

On the screen, they can also:

- Restore the draft to the current policy.
- Load the values of an earlier version.

**Field Description**

| Field Name | Description |
| --- | --- |
| Policy information | Read-only version, publication time, publisher and draft state. |
| Material, shape, gemstone and attachment scores | Data type: positive decimal number for each option. Initial data: the current score. |
| 3D cross-section and surface scores | Data type: decimal number for each option. Initial data: the current score. |
| Engraving and laser image scores | Data type: decimal number of 0 or more. Initial data: the current score. |
| 3D segment score | Data type: decimal number of 0 or more. Added for each extra different band segment. |
| Difficulty thresholds | Data type: decimal numbers for Easy, Medium, Hard and Very hard, in increasing order. A higher score is Too risky. |
| Preview impact | Compares the score and level of the published models before and after the change. |
| Publish policy | Enabled after a valid preview. Asks for confirmation. |
| Publication history | Earlier versions with their publication time. |
