-- V213__custom_design_member_email_templates.sql
-- FE-004 / FE-007 (T046): Register Member decision-result email templates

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
    'CUSTOM_ORDER_QUOTE_APPROVED',
    'Custom Order Quote Approved',
    'Notifies the owning Member when a Manager approves a custom manufacturing quote',
    'custommanufacturing',
    'ACTIVE',
    'customOrderReference,quotedAmountVnd,expiresAt,orderUrl',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
) ON DUPLICATE KEY UPDATE
    lifecycle_status = 'ACTIVE',
    allowed_placeholders = 'customOrderReference,quotedAmountVnd,expiresAt,orderUrl',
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
    '[Mland] Báo giá đơn {{customOrderReference}} đã được duyệt',
    '<p>Báo giá chế tác cho đơn <strong>{{customOrderReference}}</strong> đã được duyệt: <strong>{{quotedAmountVnd}} đ</strong>.</p><p>Hạn thanh toán: <strong>{{expiresAt}}</strong>.</p><p>Phí vận chuyển được tính tại trang thanh toán.</p><p>Xem đơn: <a href="{{orderUrl}}">{{orderUrl}}</a></p>',
    'Báo giá chế tác cho đơn {{customOrderReference}} đã được duyệt: {{quotedAmountVnd}} đ. Hạn thanh toán: {{expiresAt}}. Phí vận chuyển được tính tại trang thanh toán. Xem đơn: {{orderUrl}}',
    'ACTIVE',
    'system',
    'system',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
FROM notification_template_definition
WHERE code = 'CUSTOM_ORDER_QUOTE_APPROVED'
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
    'DESIGN_REQUEST_REJECTED',
    'Design Request Rejected',
    'Notifies the owning Member when Staff rejects a custom design request',
    'designreview',
    'ACTIVE',
    'designRequestReference,decisionReason,requestUrl',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
) ON DUPLICATE KEY UPDATE
    lifecycle_status = 'ACTIVE',
    allowed_placeholders = 'designRequestReference,decisionReason,requestUrl',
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
    '[Mland] Yêu cầu thiết kế {{designRequestReference}} đã bị từ chối',
    '<p>Yêu cầu thiết kế <strong>{{designRequestReference}}</strong> đã bị từ chối.</p><p>Lý do: {{decisionReason}}.</p><p>Xem yêu cầu: <a href="{{requestUrl}}">{{requestUrl}}</a></p>',
    'Yêu cầu thiết kế {{designRequestReference}} đã bị từ chối. Lý do: {{decisionReason}}. Xem yêu cầu: {{requestUrl}}',
    'ACTIVE',
    'system',
    'system',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
FROM notification_template_definition
WHERE code = 'DESIGN_REQUEST_REJECTED'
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
    'DESIGN_REQUEST_CLARIFICATION_REQUIRED',
    'Design Request Clarification Required',
    'Notifies the owning Member when Staff requests clarification on a custom design request',
    'designreview',
    'ACTIVE',
    'designRequestReference,decisionReason,requestUrl',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
) ON DUPLICATE KEY UPDATE
    lifecycle_status = 'ACTIVE',
    allowed_placeholders = 'designRequestReference,decisionReason,requestUrl',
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
    '[Mland] Cần bổ sung thông tin cho yêu cầu {{designRequestReference}}',
    '<p>Yêu cầu thiết kế <strong>{{designRequestReference}}</strong> cần bổ sung thông tin.</p><p>Nội dung cần làm rõ: {{decisionReason}}.</p><p>Phản hồi tại: <a href="{{requestUrl}}">{{requestUrl}}</a></p>',
    'Yêu cầu thiết kế {{designRequestReference}} cần bổ sung thông tin. Nội dung cần làm rõ: {{decisionReason}}. Phản hồi tại: {{requestUrl}}',
    'ACTIVE',
    'system',
    'system',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
FROM notification_template_definition
WHERE code = 'DESIGN_REQUEST_CLARIFICATION_REQUIRED'
ON DUPLICATE KEY UPDATE status = 'ACTIVE';
