package com.orvix.api.ops;

import java.util.List;
import java.util.Map;

/**
 * The state of one external integration, as shown to administrators. Never carries a secret:
 * {@code envVars} are variable <em>names</em>, {@code details} only non-secret values such as public
 * URLs, hostnames and timestamps.
 *
 * @param requiredForLaunch whether Orvix cannot work properly in production without it
 * @param liveCheck         whether {@code POST /admin/integrations/{key}/check} can test it for real
 */
public record IntegrationStatus(
        String key,
        String name,
        State state,
        boolean requiredForLaunch,
        String summary,
        List<String> envVars,
        Map<String, String> details,
        boolean liveCheck) {

    public enum State {
        /** A live check against the real service just passed. */
        OK,
        /** The configuration looks complete and valid; not tested against the service yet. */
        CONFIGURED,
        /** Not set up. The feature it powers is unavailable. */
        OFF,
        /** Set up, but wrong: a development default, a bad URL, or rejected traffic. */
        MISCONFIGURED,
        /** A live check against the real service failed. */
        FAILING
    }

    public IntegrationStatus with(State newState, String newSummary) {
        return new IntegrationStatus(key, name, newState, requiredForLaunch, newSummary, envVars, details, liveCheck);
    }
}
