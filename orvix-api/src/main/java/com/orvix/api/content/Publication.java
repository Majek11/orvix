package com.orvix.api.content;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Lifecycle of authored content. Engineers only ever see PUBLISHED content in lists. */
public enum Publication {
    DRAFT,
    PUBLISHED,
    ARCHIVED;

    public static Publication parse(String value) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Draft, Published or Archived.");
        }
        try {
            return valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Draft, Published or Archived.");
        }
    }
}
