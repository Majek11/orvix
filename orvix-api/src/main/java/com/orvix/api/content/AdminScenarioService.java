package com.orvix.api.content;

import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.content.ScenarioDtos.ScenarioDetail;
import com.orvix.api.content.ScenarioDtos.ScenarioRequest;
import com.orvix.api.content.ScenarioDtos.ScenarioRow;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * The admin editor for scenarios (experiences): a title and a written brief engineers answer.
 *
 * <p>Drafts may have an empty brief; publishing needs one. Scenarios are archived, never deleted:
 * engineers' submissions and reviews reference them. Every change is written to the audit log.
 */
@Service
public class AdminScenarioService {

    private final AdminAccess access;
    private final AuditService auditService;
    private final ExperienceRepository experienceRepository;
    private final SubmissionRepository submissionRepository;

    public AdminScenarioService(AdminAccess access, AuditService auditService, ExperienceRepository experienceRepository,
                                SubmissionRepository submissionRepository) {
        this.access = access;
        this.auditService = auditService;
        this.experienceRepository = experienceRepository;
        this.submissionRepository = submissionRepository;
    }

    /** Oldest first, the order engineers see them in. The catalogue is small, so it is paged in memory. */
    @Transactional(readOnly = true)
    public PageResponse<ScenarioRow> list(UUID adminId, String q, String publication, int page, int size) {
        access.requireAdmin(adminId);
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase();
        Publication only = publication == null || publication.isBlank() ? null : Publication.parse(publication);
        List<ScenarioRow> rows = experienceRepository.findAll().stream()
                .filter(e -> only == null || only.name().equals(e.getPublication()))
                .filter(e -> needle == null || (e.getTitle() != null && e.getTitle().toLowerCase().contains(needle)))
                .sorted(Comparator.comparing(Experience::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(e -> new ScenarioRow(e.getId(), e.getTitle(), e.getPublication(),
                        submissionRepository.countByExperienceId(e.getId()),
                        e.getUpdatedAt() != null ? e.getUpdatedAt() : e.getCreatedAt()))
                .toList();
        int p = PageResponse.page(page);
        int s = PageResponse.size(size);
        int from = Math.min(p * s, rows.size());
        int to = Math.min(from + s, rows.size());
        return new PageResponse<>(rows.subList(from, to), p, s, rows.size(), (rows.size() + s - 1) / s);
    }

    @Transactional(readOnly = true)
    public ScenarioDetail get(UUID adminId, UUID id) {
        access.requireAdmin(adminId);
        return detail(find(id));
    }

    @Transactional
    public ScenarioDetail create(UUID adminId, ScenarioRequest request) {
        access.requireAdmin(adminId);
        Experience e = new Experience(UUID.randomUUID(), "", "", LocalDateTime.now());
        e.setPublication(Publication.DRAFT.name());
        apply(e, request);
        auditService.logAdminAction(adminId, "Scenario Created", "SCENARIO", e.getId(), e.getTitle());
        return detail(e);
    }

    @Transactional
    public ScenarioDetail update(UUID adminId, UUID id, ScenarioRequest request) {
        access.requireAdmin(adminId);
        Experience e = find(id);
        apply(e, request);
        boolean live = Publication.PUBLISHED.name().equals(e.getPublication());
        if (live) requireComplete(e);
        auditService.logAdminAction(adminId, "Scenario Edited", "SCENARIO", e.getId(), e.getTitle() + (live ? " (live)" : ""));
        return detail(e);
    }

    @Transactional
    public ScenarioDetail setPublication(UUID adminId, UUID id, String value) {
        access.requireAdmin(adminId);
        Experience e = find(id);
        Publication target = Publication.parse(value);
        String before = e.getPublication();
        if (target == Publication.PUBLISHED) requireComplete(e);
        e.setPublication(target.name());
        e.setUpdatedAt(LocalDateTime.now());
        experienceRepository.save(e);
        auditService.logAdminAction(adminId, "Scenario " + (target == Publication.PUBLISHED ? "Published"
                        : target == Publication.ARCHIVED ? "Archived" : "Unpublished"),
                "SCENARIO", e.getId(), e.getTitle() + ": " + before + " -> " + target.name());
        return detail(e);
    }

    private void apply(Experience e, ScenarioRequest r) {
        if (r == null) throw bad("Fill in the scenario.");
        String title = r.title() == null ? "" : r.title().trim();
        if (title.isEmpty()) throw bad("Give the scenario a title.");
        if (title.length() > 255) throw bad("Keep the title under 255 characters.");
        e.setTitle(title);
        e.setPrompt(r.prompt() == null ? "" : r.prompt().strip());
        e.setUpdatedAt(LocalDateTime.now());
        experienceRepository.save(e);
    }

    private void requireComplete(Experience e) {
        if (e.getPrompt() == null || e.getPrompt().isBlank()) {
            throw bad("Before publishing, write the brief engineers will answer.");
        }
    }

    private ScenarioDetail detail(Experience e) {
        return new ScenarioDetail(e.getId(), e.getTitle(), e.getPrompt(), e.getPublication(),
                submissionRepository.countByExperienceId(e.getId()));
    }

    private Experience find(UUID id) {
        return experienceRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Scenario not found."));
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
