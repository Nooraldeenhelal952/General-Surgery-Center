package com.general.surgerycenter.room.repository;

import com.general.surgerycenter.room.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RoomRepository extends JpaRepository<Room, Integer>, JpaSpecificationExecutor<Room> {
    Optional<Room> findByRoomNumber(String roomNumber);

    // ═══════════════════════════════════════════════════════════════
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Room r SET r.roomStatus = com.general.surgerycenter.room.entity.Roomstatus.Available " +
            "WHERE r.roomStatus = com.general.surgerycenter.room.entity.Roomstatus.Occupied " +
            "AND NOT EXISTS (SELECT s FROM Surgery s " +
            "  WHERE s.operationRoom.roomId = r.roomId " +
            "  AND s.phase = com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_TWO " +
            "  AND s.deleted = false) " +
            "AND NOT EXISTS (SELECT s FROM Surgery s " +
            "  WHERE s.recoveryRoom.roomId = r.roomId " +
            "  AND s.phase = com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_THREE " +
            "  AND s.deleted = false)")
    int healStaleOccupiedRooms();
}