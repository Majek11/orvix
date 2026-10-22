package com.orvix.api.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Enables @Scheduled jobs (currently the Orvix Meet room reconciler). */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
