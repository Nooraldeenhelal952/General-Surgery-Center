package com.general.surgerycenter.room.entity;

import jakarta.persistence.*;
import lombok.*;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@Builder
@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Room_ID")
    private Integer roomId;

    @Column(name = "Room_number", nullable = false, length = 100)
    private String roomNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "Room_class", nullable = false)
    private Roomclass roomClass;

    @Enumerated(EnumType.STRING)
    @Column(name = "Room_Status", nullable = false)
    @Builder.Default
    private Roomstatus roomStatus = Roomstatus.Available;
}