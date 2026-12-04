package com.general.surgerycenter.config;
public final class LikeEscapeUtil {

    public static final char ESCAPE_CHAR = '\\';

    private LikeEscapeUtil() {
    }

    public static String escape(String input) {
        if (input == null) return null;
        return input
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
    public static String trimAndEscape(String input) {
        if (input == null) return null;
        String trimmed = input.trim();
        return trimmed.isEmpty() ? null : escape(trimmed);
    }
}