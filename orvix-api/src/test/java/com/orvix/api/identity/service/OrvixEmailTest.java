package com.orvix.api.identity.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class OrvixEmailTest {

    @Test
    void userContentIsEscapedInHtml() {
        OrvixEmail email = OrvixEmail.builder("You have feedback")
                .paragraph("Hi <script>alert(1)</script>,")
                .quote("From the review", "Use \"idempotency\" & <b>retries</b>")
                .action("Open in Orvix", "https://useorvix.site/reviews?a=1&b=\"x\"")
                .build();

        String html = email.html();
        assertThat(html).doesNotContain("<script>").doesNotContain("<b>retries</b>");
        assertThat(html).contains("Hi &lt;script&gt;alert(1)&lt;/script&gt;,")
                .contains("&amp; &lt;b&gt;retries&lt;/b&gt;")
                .contains("href=\"https://useorvix.site/reviews?a=1&amp;b=&quot;x&quot;\"");
    }

    @Test
    void textVersionCarriesEverythingTheHtmlDoes() {
        OrvixEmail email = OrvixEmail.builder("Verify your Orvix email")
                .heading("Welcome to Orvix")
                .paragraph("You're one step away.")
                .action("Verify email address", "https://useorvix.site/verify-email/t")
                .note("This link expires in 24 hours and works once.")
                .footnote("If it wasn't you, you can ignore this email.")
                .build();

        assertThat(email.text()).startsWith("Welcome to Orvix\n\n")
                .contains("Verify email address:\nhttps://useorvix.site/verify-email/t")
                .contains("expires in 24 hours")
                .contains("If it wasn't you");
        assertThat(email.html()).contains("Welcome to Orvix").contains("https://useorvix.site/verify-email/t")
                .contains("Button not working?");
    }

    @Test
    void headingDefaultsToSubjectAndEmptyPartsAreLeftOut() {
        OrvixEmail email = OrvixEmail.builder("Orvix test email").paragraph("Hello.").build();
        assertThat(email.text()).startsWith("Orvix test email\n\n");
        assertThat(email.html()).doesNotContain("Button not working?").doesNotContain("From the review");
    }
}
