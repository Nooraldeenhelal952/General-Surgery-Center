package com.general.surgerycenter.room.service;

import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.Roomclass;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface RoomService {

    Room saveRoom(Room room);

    // ✅ paginated
    Page<Room> getAllRooms(Pageable pageable);

    Room getRoomById(Integer id);

    // ✅ paginated
    Page<Room> searchRoomsWithSpec(String roomNumber, String roomClass, String roomStatus,
                                   Pageable pageable);

    // List — للـ dropdowns
    List<Room> getAllAvailableRooms();

    List<Room> getRoomsByClass(Roomclass roomClass);

    Room updateRoom(Integer id, Room room);

    void deleteRoom(Integer id);

    void restoreRoom(Integer id);

    void hardDeleteRoom(Integer id);

    Room toggleRoomStatus(Integer id);

    Room markRoomPreparing(Integer id);

    Room markRoomAvailable(Integer id);

    Room markRoomOccupied(Integer id);

    List<Room> getAvailableRecoveryRooms(Roomclass roomClass);
}