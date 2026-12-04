package com.general.surgerycenter.room.controller;

import com.general.surgerycenter.audit.aspect.Auditable;
import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.room.entity.Room;
import com.general.surgerycenter.room.entity.Roomclass;
import com.general.surgerycenter.room.service.RoomService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/rooms")
public class RoomController {

    @Autowired
    private RoomService roomService;

    // ═══════════════════════════════════════════════════════════
    //  ✍️ عمليات الكتابة — ADMIN فقط
    // ═══════════════════════════════════════════════════════════

    @PostMapping("/save")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.CREATE, entityType = "Room",
            description = "إضافة غرفة جديدة")
    public ResponseEntity<Room> createRoom(@RequestBody Room room) {
        return ResponseEntity.status(HttpStatus.CREATED).body(roomService.saveRoom(room));
    }

    @DeleteMapping("/delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.SOFT_DELETE, entityType = "Room",
            description = "أرشفة غرفة (تحويل لصيانة)", idParam = "id")
    public ResponseEntity<Map<String, Object>> deleteRoom(@PathVariable Integer id) {
        roomService.deleteRoom(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم أرشفة الغرفة (تحويلها إلى Maintenance) بنجاح",
                "roomId", id
        ));
    }

    @PatchMapping("/restore/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.RESTORE, entityType = "Room",
            description = "استعادة غرفة مؤرشفة", idParam = "id")
    public ResponseEntity<Room> restoreRoom(@PathVariable Integer id) {
        roomService.restoreRoom(id);
        return ResponseEntity.ok(roomService.getRoomById(id));
    }

    @PatchMapping("/toggle-status/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Room",
            description = "تفعيل/تعطيل غرفة", idParam = "id")
    public ResponseEntity<Room> toggleRoomStatus(@PathVariable Integer id) {
        return ResponseEntity.ok(roomService.toggleRoomStatus(id));
    }

    @DeleteMapping("/hard-delete/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Auditable(action = AuditAction.HARD_DELETE, entityType = "Room",
            description = "حذف نهائي لغرفة", idParam = "id")
    public ResponseEntity<Map<String, Object>> hardDeleteRoom(@PathVariable Integer id) {
        roomService.hardDeleteRoom(id);
        return ResponseEntity.ok(Map.of(
                "status", 200,
                "message", "تم الحذف النهائي للغرفة بنجاح",
                "roomId", id
        ));
    }

    // ═══════════════════════════════════════════════════════════
    //  📖 عمليات القراءة — ADMIN + RECEPTIONIST
    // ═══════════════════════════════════════════════════════════

    @GetMapping("/get-all")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Room>> getAllRooms(
            @PageableDefault(size = 20, sort = "roomId") Pageable pageable) {
        return ResponseEntity.ok(roomService.getAllRooms(pageable));
    }

    @GetMapping("/get-by-id")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Room> getRoomById(@RequestParam Integer id) {
        return ResponseEntity.ok(roomService.getRoomById(id));
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<Page<Room>> searchRooms(
            @RequestParam(required = false) String roomNumber,
            @RequestParam(required = false) String roomClass,
            @RequestParam(required = false) String roomStatus,
            @PageableDefault(size = 20, sort = "roomId") Pageable pageable) {
        return ResponseEntity.ok(
                roomService.searchRoomsWithSpec(roomNumber, roomClass, roomStatus, pageable));
    }

    @GetMapping("/available")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Room>> getAvailableRooms() {
        return ResponseEntity.ok(roomService.getAllAvailableRooms());
    }

    @GetMapping("/by-class")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Room>> getRoomsByClass(@RequestParam String roomClass) {
        return ResponseEntity.ok(roomService.getRoomsByClass(Roomclass.valueOf(roomClass)));
    }

    @GetMapping("/available-recovery/{roomClass}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<List<Room>> getAvailableRecoveryRooms(@PathVariable String roomClass) {
        return ResponseEntity.ok(roomService.getAvailableRecoveryRooms(Roomclass.valueOf(roomClass)));
    }

    @PutMapping("/update/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Room",
            description = "تعديل بيانات غرفة", idParam = "id")
    public ResponseEntity<Room> updateRoom(@PathVariable Integer id, @RequestBody Room room) {
        return ResponseEntity.ok(roomService.updateRoom(id, room));
    }

    @PatchMapping("/mark-preparing/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Room",
            description = "تحويل غرفة إلى Preparing", idParam = "id")
    public ResponseEntity<Room> markPreparing(@PathVariable Integer id) {
        return ResponseEntity.ok(roomService.markRoomPreparing(id));
    }

    @PatchMapping("/mark-available/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Room",
            description = "تحويل غرفة إلى Available", idParam = "id")
    public ResponseEntity<Room> markAvailable(@PathVariable Integer id) {
        return ResponseEntity.ok(roomService.markRoomAvailable(id));
    }

    @PatchMapping("/mark-occupied/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    @Auditable(action = AuditAction.UPDATE, entityType = "Room",
            description = "تحويل غرفة إلى Occupied", idParam = "id")
    public ResponseEntity<Room> markOccupied(@PathVariable Integer id) {
        return ResponseEntity.ok(roomService.markRoomOccupied(id));
    }
}