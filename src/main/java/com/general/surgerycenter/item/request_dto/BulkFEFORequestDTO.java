package com.general.surgerycenter.item.request_dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BulkFEFORequestDTO {

    @NotEmpty(message = "Item IDs list cannot be empty")
    @Size(max = 100, message = "لا يمكن طلب أكثر من 100 صنف في المرة الواحدة")
    private List<Integer> itemIds;
}