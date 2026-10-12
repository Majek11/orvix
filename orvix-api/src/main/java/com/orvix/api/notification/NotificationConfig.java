package com.orvix.api.notification;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Enables @Async so notifications are sent off the request thread (Spring Boot's task executor). */
@Configuration
@EnableAsync
public class NotificationConfig {
}
