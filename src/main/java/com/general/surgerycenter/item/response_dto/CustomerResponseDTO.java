package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerResponseDTO {

    private Integer customerId;
    private String name;
    private String phone;
    private String nationalId;   // ✨ جديد
    private String address;
    private String notes;
    private LocalDateTime createdAt;
}