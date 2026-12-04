package com.general.surgerycenter.room.service;

import com.general.surgerycenter.room.exception.RoomBusyException;
import com.general.surgerycenter.room.exception.RoomInUseException;
import com.general.surgerycenter.room.exception.RoomNumberAlreadyExistsException;
import com.general.surgerycenter.room.exception.RoomNumberNotFoundException;
import com.general.surgerycenter.room.exception.RoomNumberRequiredException;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.Roomclass;
import com.general.surgerycenter.room.entity.Roomstatus;
import com.general.surgerycenter.room.repository.RoomRepository;
import com.general.surgerycenter.room.specification.RoomSpecification;
import com.general.surgerycenter.surgery.repository.SurgeryRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RoomServiceImpl implements RoomService {

    private final RoomRepository roomRepository;
    private final SurgeryRepository surgeryRepository;

    public RoomServiceImpl(RoomRepository roomRepository,
                           SurgeryRepository surgeryRepository) {
        this.roomRepository = roomRepository;
        this.surgeryRepository = surgeryRepository;
    }

    private void validateRoomData(Room room) {
        if (room.getRoomNumber() == null || room.getRoomNumber().trim().isEmpty()) {
            throw new RoomNumberRequiredException("رقم الغرفة مطلوب ولا يمكن أن يكون فارغاً");
        }
        if (room.getRoomClass() == null) {
            throw new IllegalArgumentException("يجب تحديد فئة الغرفة");
        }
    }

    @Override
    @Transactional
    public Room saveRoom(Room room) {
        validateRoomData(room);
        roomRepository.findByRoomNumber(room.getRoomNumber().trim())
                .ifPresent(existing -> {
                    throw new RoomNumberAlreadyExistsException(
                            "رقم الغرفة " + room.getRoomNumber() + " موجود بالفعل");
                });
        if (room.getRoomStatus() == null) {
            room.setRoomStatus(Roomstatus.Available);
        }
        return roomRepository.save(room);
    }

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Room> getAllRooms(Pageable pageable) {
        return roomRepository.findAll(pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Room getRoomById(Integer id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> new RoomNumberNotFoundException("الغرفة غير موجودة برقم: " + id));
    }

    // ✅ paginated
    @Override
    @Transactional(readOnly = true)
    public Page<Room> searchRoomsWithSpec(String roomNumber, String roomClass, String roomStatus,
                                          Pageable pageable) {
        Roomclass cls = null;
        Roomstatus status = null;
        if (roomClass != null && !roomClass.isEmpty()) {
            try { cls = Roomclass.valueOf(roomClass); } catch (IllegalArgumentException ignored) {}
        }
        if (roomStatus != null && !roomStatus.isEmpty()) {
            try { status = Roomstatus.valueOf(roomStatus); } catch (IllegalArgumentException ignored) {}
        }
        Specification<Room> spec = RoomSpecification.filterRooms(roomNumber, cls, status);
        return roomRepository.findAll(spec, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Room> getAllAvailableRooms() {
        Specification<Room> spec = RoomSpecification.filterRooms(null, null, Roomstatus.Available);
        return roomRepository.findAll(spec);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Room> getRoomsByClass(Roomclass roomClass) {
        Specification<Room> spec = RoomSpecification.filterRooms(null, roomClass, null);
        return roomRepository.findAll(spec);
    }

    @Override
    @Transactional
    public Room updateRoom(Integer id, Room room) {
        Room existing = getRoomById(id);
        if (room.getRoomNumber() != null && !room.getRoomNumber().trim().isEmpty()) {
            if (!existing.getRoomNumber().equals(room.getRoomNumber().trim())) {
                roomRepository.findByRoomNumber(room.getRoomNumber().trim())
                        .ifPresent(existingRoom -> {
                            throw new RoomNumberAlreadyExistsException(
                                    "رقم الغرفة " + room.getRoomNumber() + " موجود بالفعل");
                        });
            }
            existing.setRoomNumber(room.getRoomNumber().trim());
        } else if (room.getRoomNumber() != null && room.getRoomNumber().trim().isEmpty()) {
            throw new RoomNumberRequiredException("رقم الغرفة لا يمكن أن يكون فارغاً");
        }
        if (room.getRoomClass() != null) existing.setRoomClass(room.getRoomClass());
        if (room.getRoomStatus() != null) existing.setRoomStatus(room.getRoomStatus());
        return roomRepository.save(existing);
    }

    @Override
    @Transactional
    public void deleteRoom(Integer id) {
        Room room = getRoomById(id);
        if (room.getRoomStatus() == Roomstatus.Occupied
                || room.getRoomStatus() == Roomstatus.Preparing) {
            throw new RoomBusyException("لا يمكن أرشفة غرفة مشغولة أو قيد التجهيز");
        }
        room.setRoomStatus(Roomstatus.Maintenance);
        roomRepository.save(room);
    }

    @Override
    @Transactional
    public void restoreRoom(Integer id) {
        Room room = getRoomById(id);
        room.setRoomStatus(Roomstatus.Available);
        roomRepository.save(room);
    }

    @Override
    @Transactional
    public void hardDeleteRoom(Integer id) {
        Room room = getRoomById(id);
        boolean inUse = surgeryRepository
                .existsByOperationRoom_RoomIdOrRecoveryRoom_RoomId(id, id);
        if (inUse) {
            throw new RoomInUseException(
                    "لا يمكن حذف الغرفة نهائياً لوجود عمليات جراحية مرتبطة بها");
        }
        roomRepository.delete(room);
    }

    @Override
    @Transactional
    public Room toggleRoomStatus(Integer id) {
        Room room = getRoomById(id);
        if (room.getRoomStatus() == Roomstatus.Occupied
                || room.getRoomStatus() == Roomstatus.Preparing) {
            throw new RoomBusyException("لا يمكن تغيير حالة غرفة مشغولة أو قيد التجهيز");
        }
        if (room.getRoomStatus() == Roomstatus.Maintenance) {
            room.setRoomStatus(Roomstatus.Available);
        } else {
            room.setRoomStatus(Roomstatus.Maintenance);
        }
        return roomRepository.save(room);
    }

    @Override
    @Transactional
    public Room markRoomPreparing(Integer id) {
        Room room = getRoomById(id);
        room.setRoomStatus(Roomstatus.Preparing);
        return roomRepository.save(room);
    }

    @Override
    @Transactional
    public Room markRoomAvailable(Integer id) {
        Room room = getRoomById(id);
        room.setRoomStatus(Roomstatus.Available);
        return roomRepository.save(room);
    }

    @Override
    @Transactional
    public Room markRoomOccupied(Integer id) {
        Room room = getRoomById(id);
        room.setRoomStatus(Roomstatus.Occupied);
        return roomRepository.save(room);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Room> getAvailableRecoveryRooms(Roomclass roomClass) {
        if (roomClass != Roomclass.INTERNAL_STANDARD && roomClass != Roomclass.INTERNAL_VIP) {
            throw new IllegalArgumentException(
                    "يجب تحديد غرفة داخلية (INTERNAL_STANDARD أو INTERNAL_VIP)");
        }
        Specification<Room> spec = RoomSpecification.filterRooms(null, roomClass, Roomstatus.Available);
        return roomRepository.findAll(spec);
    }
}