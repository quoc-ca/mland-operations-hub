### 6.1 Document Management

All reports are written as Markdown fragments in the Git repository, which is the single source of truth. A Python and Pandoc tool builds each report into Word format using the shared FPT template. On every push to `develop`, GitHub Actions rebuilds the reports and publishes them to Google Docs and Google Sheets for review.

Comments from the supervisor or teammates on Google Docs are applied back to the Markdown source, never edited directly in the published copy. Each report keeps a change log table that the team updates by hand, with the date, the change type, the person in charge, and the sections changed. Feature specifications are kept in the same repository and approved by the feature owner before implementation.
