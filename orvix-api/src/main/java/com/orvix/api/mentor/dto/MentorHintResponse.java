package com.orvix.api.mentor.dto;

public record MentorHintResponse(
    int hintLevel,
    MentorMessageDTO hintMessage
) {}
