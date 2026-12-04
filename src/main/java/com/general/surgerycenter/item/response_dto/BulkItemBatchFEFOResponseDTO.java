package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BulkItemBatchFEFOResponseDTO {

    private Integer itemId;
    private String itemName;

    @Builder.Default
    private List<ItemBatchResponseDTO> batches = new ArrayList<>();
}