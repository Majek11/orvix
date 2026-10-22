package com.orvix.api.common;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/** One page of a list. {@code page} is zero-based. */
public record PageResponse<T>(List<T> items, int page, int size, long totalItems, int totalPages) {

    public static final int MAX_SIZE = 100;

    public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(page.getContent().stream().map(mapper).toList(),
                page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    /** Clamps client-supplied paging to sane bounds. */
    public static int size(int requested) {
        return Math.max(1, Math.min(requested, MAX_SIZE));
    }

    public static int page(int requested) {
        return Math.max(0, requested);
    }
}
