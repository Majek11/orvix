package com.orvix.api.mentorship.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.util.Map;

@JsonIgnoreProperties(ignoreUnknown = true)
public record CalendlyWebhookPayload(
        String event,
        PayloadData payload
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PayloadData(
            String uri,
            String event,
            String email,
            String name,
            String status,
            @JsonProperty("start_time") String startTime,
            @JsonProperty("end_time") String endTime,
            String timezone,
            LocationData location,
            @JsonProperty("questions_and_answers") List<QuestionAnswer> questionsAndAnswers,
            TrackingData tracking,
            @JsonProperty("scheduled_event") ScheduledEvent scheduledEvent
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record LocationData(
            String type,
            @JsonProperty("join_url") String joinUrl,
            String location
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record QuestionAnswer(
            String question,
            String answer
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record TrackingData(
            @JsonProperty("utm_campaign") String utmCampaign,
            @JsonProperty("utm_source") String utmSource,
            @JsonProperty("utm_medium") String utmMedium,
            @JsonProperty("utm_content") String utmContent,
            @JsonProperty("utm_term") String utmTerm,
            @JsonProperty("salesforce_uuid") String salesforceUuid
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ScheduledEvent(
            String uri,
            String name,
            @JsonProperty("start_time") String startTime,
            @JsonProperty("end_time") String endTime,
            LocationData location,
            String status
    ) {}
}
