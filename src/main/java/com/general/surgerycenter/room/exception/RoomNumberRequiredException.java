package com.general.surgerycenter.room.exception;

public class RoomNumberRequiredException extends RuntimeException {

    public RoomNumberRequiredException(String message) {
        super(message);
    }

    public RoomNumberRequiredException(String message, Throwable cause) {
        super(message, cause);
    }
}