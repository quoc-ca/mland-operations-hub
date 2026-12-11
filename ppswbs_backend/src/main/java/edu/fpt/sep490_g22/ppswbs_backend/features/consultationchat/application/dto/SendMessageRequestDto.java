package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto;

import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SendMessageRequestDto {
    @Size(max = 2000, message = "message tối đa 2000 ký tự")
    private String message;

    @Size(max = 3, message = "tối đa 3 ảnh mỗi tin nhắn")
    private List<String> imageUrls;
}
