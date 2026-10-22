package com.orvix.api.billing.paystack;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.billing.service.BillingSettings;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class PaystackConfig {

    /** Without a secret key every call fails with a clear message; billing reports itself unavailable. */
    @Bean
    public PaystackClient paystackClient(BillingSettings settings, ObjectMapper mapper,
                                         @Value("${orvix.billing.paystack.base-url:https://api.paystack.co}") String baseUrl) {
        return new HttpPaystackClient(baseUrl, settings.secretKey() == null ? "" : settings.secretKey(), mapper);
    }
}
