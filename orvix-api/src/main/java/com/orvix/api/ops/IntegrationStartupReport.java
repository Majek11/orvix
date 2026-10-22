package com.orvix.api.ops;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Logs one line per integration when the API starts, so the deploy log shows at a glance what is
 * switched on, what is off, and what is misconfigured (names and states only, never values).
 * Production also refuses to start on insecure configuration: see ProductionConfigValidator.
 */
@Component
public class IntegrationStartupReport {

    private static final Logger log = LoggerFactory.getLogger(IntegrationStartupReport.class);

    private final IntegrationStatusService service;

    public IntegrationStartupReport(IntegrationStatusService service) {
        this.service = service;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void report() {
        for (IntegrationStatus s : service.configReport(null)) {
            String line = String.format("[Integrations] %-38s %-13s %s", s.name(), s.state(), s.summary());
            boolean attention = s.state() == IntegrationStatus.State.MISCONFIGURED
                    || (s.requiredForLaunch() && s.state() == IntegrationStatus.State.OFF);
            if (attention) log.warn(line);
            else log.info(line);
        }
    }
}
