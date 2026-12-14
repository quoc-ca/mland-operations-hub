#### 12.1.1 AI Support Chat

![](assets/screens/live/12-ai-support-chat.png)

This screen allows Guests and Members to:

- Ask the AI assistant about the services, workshops and products of Mland.
- View the number of questions left today.
- Clear the chat history.

**Field Description**

| Field Name | Description |
| --- | --- |
| Questions left | Read-only. A Guest has 3 questions per day and a Member has 10. The count resets at 00:00. |
| Chat history | Questions and answers in order. Initial data: the history stored in the browser. |
| Question | Data type: string, required, at most 2,000 characters. |
| Send question | Disabled when the question is empty, an answer is pending or no question is left. |
