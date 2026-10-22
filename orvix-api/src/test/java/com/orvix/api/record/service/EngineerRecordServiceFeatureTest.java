package com.orvix.api.record.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.entity.CompetencyEvidence;
import com.orvix.api.competency.repository.CompetencyEvidenceRepository;
import com.orvix.api.record.entity.FeaturedEvidence;
import com.orvix.api.record.repository.FeaturedEvidenceRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** F13: an engineer can only feature their own competency evidence on their record. */
class EngineerRecordServiceFeatureTest {

    private final CompetencyEvidenceRepository evidenceRepository = Mockito.mock(CompetencyEvidenceRepository.class);
    private final FeaturedEvidenceRepository featuredRepository = Mockito.mock(FeaturedEvidenceRepository.class);
    // CompetencyService / ProgressionService are not used by featureEvidence.
    private final EngineerRecordService service = new EngineerRecordService(null, null, evidenceRepository,
            null, null, null, null, featuredRepository);

    private CompetencyEvidence evidenceOf(UUID owner) {
        CompetencyEvidence e = new CompetencyEvidence(UUID.randomUUID(), owner, UUID.randomUUID(), null, null,
                CompetencyAssessmentLevel.DEVELOPING, "Observed", "REVIEW");
        when(evidenceRepository.findById(e.getId())).thenReturn(Optional.of(e));
        return e;
    }

    @Test
    void ownEvidenceCanBeFeatured() {
        UUID me = UUID.randomUUID();
        CompetencyEvidence mine = evidenceOf(me);
        when(featuredRepository.findByUserIdAndEvidenceId(me, mine.getId())).thenReturn(Optional.empty());

        service.featureEvidence(me, mine.getId(), "proud of this");

        verify(featuredRepository).save(any(FeaturedEvidence.class));
    }

    @Test
    void anotherEngineersEvidenceCannotBeFeatured() {
        UUID me = UUID.randomUUID();
        CompetencyEvidence theirs = evidenceOf(UUID.randomUUID());

        assertThatThrownBy(() -> service.featureEvidence(me, theirs.getId(), "not mine"))
                .isInstanceOf(IllegalArgumentException.class);
        verify(featuredRepository, never()).save(any());
    }

    @Test
    void unknownEvidenceCannotBeFeatured() {
        UUID me = UUID.randomUUID();
        UUID missing = UUID.randomUUID();
        when(evidenceRepository.findById(missing)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.featureEvidence(me, missing, null))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
