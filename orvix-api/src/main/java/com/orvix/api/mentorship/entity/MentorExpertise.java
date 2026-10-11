package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "mentor_expertise")
public class MentorExpertise {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mentor_id", nullable = false)
    private HumanMentorProfile mentorProfile;

    @Column(nullable = false)
    private String topic;

    public MentorExpertise() {}

    public MentorExpertise(HumanMentorProfile mentorProfile, String topic) {
        this.id = UUID.randomUUID();
        this.mentorProfile = mentorProfile;
        this.topic = topic;
    }

    public UUID getId() { return id; }
    public HumanMentorProfile getMentorProfile() { return mentorProfile; }
    public String getTopic() { return topic; }
}
