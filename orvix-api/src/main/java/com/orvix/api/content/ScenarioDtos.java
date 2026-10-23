package com.orvix.api.content;

import java.time.LocalDateTime;
import java.util.UUID;

/** Request and response shapes for the admin scenario editor. */
public final class ScenarioDtos {

    private ScenarioDtos() {}

    public record ScenarioRow(UUID id, String title, String publication, long submissions, LocalDateTime updatedAt) {}

    public record ScenarioDetail(UUID id, String title, String prompt, String publication, long submissions) {}

    public record ScenarioRequest(String title, String prompt) {}
}
