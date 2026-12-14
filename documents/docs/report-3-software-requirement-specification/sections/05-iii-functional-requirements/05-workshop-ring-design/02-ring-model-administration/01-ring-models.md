#### 5.2.1 Ring Models

![](assets/screens/live/105-ring-model-management.png)

![](assets/screens/live/105b-ring-model-form.png)

This screen allows Managers to:

- View the suggested ring models for the 2D and 3D designers.
- Create a ring model or edit an existing one.
- Show or hide a ring model.
- Delete a ring model that no customer design uses.
- Choose the workshop package recommended for each difficulty level.

**Field Description**

| Field Name | Description |
| --- | --- |
| Model tabs | Options: 2D models, 3D models. Default: 2D models. |
| Model list | Image, name, model code, status, difficulty and reference price. |
| Delete permanently | Disabled when a customer design uses the model. Asks for confirmation. |
| **Model form** | |
| Active | Check box. Only active models are shown to customers. An active model needs an image, scored options and a level below Too risky. |
| Model code | Data type: string, required. It cannot be changed after creation. |
| Model name | Data type: string, required. |
| Description | Data type: string. |
| Model image | Image file shown on the model card. The image of a 3D model is captured from its preview. |
| Dimensions | Read-only size 8, thickness 1.8 mm and width 3.5 mm. |
| Material | Initial values: active materials. Required. |
| Band shape | Initial values: active band shapes. Required. |
| Default gemstones | Initial values: active gemstones. At most 10 stones. |
| Attachments | Initial values: active decorative details. Optional. |
| Band segments | 3D models only. Whole number from 1 to 8. |
| Cross-section / Surface finish | 3D models only. Chosen for each segment, with the same options as Ring Configuration. |
| Difficulty and reference price | Read-only score, level and price calculated from the selected options. |
| Create model | Saves the model and returns to the model list. |
| **Recommended workshops** | |
| Easy / Medium / Hard / Very hard | Initial values: published workshop packages. One package is required for each level. A package that is no longer published is marked. |
| Too risky | Read-only. No package; the customer is advised to request custom crafting. |
| Save mappings | Asks for confirmation. The change applies to all saved designs at once. |
