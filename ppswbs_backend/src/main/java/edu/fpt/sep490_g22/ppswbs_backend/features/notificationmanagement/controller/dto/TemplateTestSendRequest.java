package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto;

import lombok.Builder;

import java.util.Map;

/** Sample values for a test send (FR-040). There is deliberately no recipient field. */
@Builder
public record TemplateTestSendRequest(
        Map<String, Object> sampleData
) {}
