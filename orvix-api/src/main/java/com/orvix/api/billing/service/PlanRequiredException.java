package com.orvix.api.billing.service;

/** The action needs Pro (HTTP 402, code PLAN_REQUIRED, so the web app can offer an upgrade). */
public class PlanRequiredException extends RuntimeException {
    public PlanRequiredException(String message) {
        super(message);
    }
}
