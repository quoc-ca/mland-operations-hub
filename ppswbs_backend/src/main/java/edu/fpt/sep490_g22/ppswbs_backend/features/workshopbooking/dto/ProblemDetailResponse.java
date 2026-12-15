package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.net.URI;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProblemDetailResponse {
    private URI type;
    private String title;
    private int status;
    private String code;
    private String detail;
    private String correlationId;
    /** 003.1 Clarifications 2026-12-01: present only on a limit refusal. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Integer limit;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Long windowSeconds;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Long retryAfterSeconds;
    /** FR-041a (2026-12-01): present only on 400 BUYER_VERIFICATION_FAILED. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Integer remainingAttempts;
}
