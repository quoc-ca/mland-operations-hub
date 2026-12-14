-- V239__custom_order_in_production_email_templates.sql
-- FE-004 / ST_NM_09: Register notification templates for Custom Order Paid & In-Production alerts

INSERT INTO notification_template_definition (
    code,
    name,
    description,
    owning_module,
    lifecycle_status,
    allowed_placeholders,
    created_at,
    updated_at
) VALUES (
    'CUSTOM_ORDER_IN_PRODUCTION',
    'Custom Order Paid and In Production',
    'Notifies the owning Member when a custom order is paid and queued/moved into production',
    'custommanufacturing',
    'ACTIVE',
    'customOrderReference,status',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
) ON DUPLICATE KEY UPDATE
    lifecycle_status = 'ACTIVE',
    allowed_placeholders = 'customOrderReference,status',
    updated_at = CURRENT_TIMESTAMP(6);

INSERT INTO notification_template_version (
    template_definition_id,
    version_number,
    subject_template,
    html_template,
    plain_text_template,
    status,
    created_by,
    activated_by,
    activated_at,
    created_at,
    updated_at
)
SELECT
    id,
    1,
    '[Mland] Cập nhật đơn chế tác {{customOrderReference}} ({{status}})',
    '<p>Đơn chế tác <strong>{{customOrderReference}}</strong> đã được cập nhật trạng thái: <strong>{{status}}</strong>.</p>',
    'Đơn chế tác {{customOrderReference}} đã được cập nhật trạng thái: {{status}}.',
    'ACTIVE',
    'system',
    'system',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
FROM notification_template_definition
WHERE code = 'CUSTOM_ORDER_IN_PRODUCTION'
ON DUPLICATE KEY UPDATE status = 'ACTIVE';

INSERT INTO notification_template_definition (
    code,
    name,
    description,
    owning_module,
    lifecycle_status,
    allowed_placeholders,
    created_at,
    updated_at
) VALUES (
    'CUSTOM_ORDER_IN_PRODUCTION_ALERT',
    'Custom Order Paid and In Production Internal Alert',
    'Notifies involved Staff and Managers when a custom order is paid or enters production',
    'custommanufacturing',
    'ACTIVE',
    'customOrderReference,status,recipientRole',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
) ON DUPLICATE KEY UPDATE
    lifecycle_status = 'ACTIVE',
    allowed_placeholders = 'customOrderReference,status,recipientRole',
    updated_at = CURRENT_TIMESTAMP(6);

INSERT INTO notification_template_version (
    template_definition_id,
    version_number,
    subject_template,
    html_template,
    plain_text_template,
    status,
    created_by,
    activated_by,
    activated_at,
    created_at,
    updated_at
)
SELECT
    id,
    1,
    '[Mland][{{recipientRole}}] Đơn chế tác {{customOrderReference}} ({{status}})',
    '<p>[{{recipientRole}}] Đơn chế tác <strong>{{customOrderReference}}</strong> đã chuyển sang trạng thái: <strong>{{status}}</strong>.</p>',
    '[{{recipientRole}}] Đơn chế tác {{customOrderReference}} đã chuyển sang trạng thái: {{status}}.',
    'ACTIVE',
    'system',
    'system',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
FROM notification_template_definition
WHERE code = 'CUSTOM_ORDER_IN_PRODUCTION_ALERT'
ON DUPLICATE KEY UPDATE status = 'ACTIVE';
