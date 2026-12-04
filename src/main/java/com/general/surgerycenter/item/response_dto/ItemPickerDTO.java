package com.general.surgerycenter.item.response_dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemPickerDTO {
    private Integer itemId;
    private String itemName;
}