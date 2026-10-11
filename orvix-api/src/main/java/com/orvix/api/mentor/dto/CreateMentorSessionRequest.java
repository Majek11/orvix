package com.orvix.api.mentor.dto;

import com.orvix.api.mentor.entity.MentorMode;
import java.util.UUID;

public record CreateMentorSessionRequest(
    UUID assignmentId,
    MentorMode mode
) {}
