#### 4.6.3 Locations and Slots

![](assets/screens/live/77-locations-and-slots.png)

This screen allows Managers to:

- Create and edit branches.
- Create and edit the time slots of a branch.
- Create sessions one by one or in bulk.
- Change the capacity, check-in time and sales status of a session.

**Field Description**

| Field Name | Description |
| --- | --- |
| Tabs | Options: Branches, Slots, Sessions. Default: Branches. |
| **Branches** | |
| Code / Name | Data type: string, required. |
| Address | Data type: string. |
| Active | Check box, selected by default. |
| **Slots** | |
| Branch | Initial values: active branches. Default: the first active branch. |
| Label | Data type: string. Name of the slot. |
| Starts at / Ends at | Data type: time. Default: 09:00 and 12:00. The start must be before the end, and slots cannot overlap. |
| **Sessions** | |
| Workshop date | Data type: date, or a date range when sessions are created in bulk. |
| Slots / Weekdays | Check boxes used when sessions are created in bulk. Existing sessions are skipped. |
| Capacity | Data type: whole number from 1 to 100. Default: 10. It cannot be lower than the number of sold tickets. |
| Check-in opens at | Data type: date and time, not later than the start. Default: 60 minutes before the start. |
| Status | Options: Draft, Published, Sales paused. Default: Draft. |
