package com.general.surgerycenter.room.exception;

public class RoomInUseException extends RuntimeException {
    public RoomInUseException(String message) {
        super(message);
    }
}