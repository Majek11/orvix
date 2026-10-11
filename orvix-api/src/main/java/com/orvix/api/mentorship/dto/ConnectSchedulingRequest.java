package com.orvix.api.mentorship.dto;

public record ConnectSchedulingRequest(
        String calendlyUrl,
        String calendlyUserUri
) {}
