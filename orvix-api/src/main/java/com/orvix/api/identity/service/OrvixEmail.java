package com.orvix.api.identity.service;

import org.springframework.web.util.HtmlUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * One Orvix email, rendered twice: a branded HTML version and a plain-text fallback.
 *
 * <p>The HTML follows the web app's design tokens (Orvix blue #266df0, graphite #121418, Geist,
 * 12px cards, an 8px button) using tables and inline styles, which is what Gmail and Outlook
 * render reliably. The "// Orvix" wordmark is text, so it shows even when images are blocked.
 * Every value is HTML-escaped: names and review snippets are user content.
 */
public final class OrvixEmail {

    private static final String FONT = "'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    private static final String MONO = "'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

    private final String subject;
    private final String preheader;
    private final String eyebrow;
    private final String heading;
    private final List<String> paragraphs;
    private final String quoteLabel;
    private final String quote;
    private final String actionLabel;
    private final String actionUrl;
    private final String note;
    private final String footnote;

    private OrvixEmail(Builder b) {
        this.subject = b.subject;
        this.preheader = b.preheader;
        this.eyebrow = b.eyebrow;
        this.heading = b.heading;
        this.paragraphs = List.copyOf(b.paragraphs);
        this.quoteLabel = b.quoteLabel;
        this.quote = b.quote;
        this.actionLabel = b.actionLabel;
        this.actionUrl = b.actionUrl;
        this.note = b.note;
        this.footnote = b.footnote;
    }

    public static Builder builder(String subject) {
        return new Builder(subject);
    }

    public String subject() { return subject; }

    /** The link the email exists to deliver (also what the dev-mode log prints). */
    public String actionUrl() { return actionUrl; }

    public String text() {
        StringBuilder t = new StringBuilder().append(heading).append("\n\n");
        for (String p : paragraphs) t.append(p).append("\n\n");
        if (hasQuote()) t.append(quoteLabel).append(":\n\"").append(quote.trim()).append("\"\n\n");
        if (actionUrl != null) t.append(actionLabel).append(":\n").append(actionUrl).append("\n\n");
        if (note != null) t.append(note).append("\n\n");
        t.append("--\n");
        if (footnote != null) t.append(footnote).append("\n");
        return t.append("// Orvix. Engineering is more than writing code.\n").toString();
    }

    public String html() {
        StringBuilder h = new StringBuilder(8192);
        h.append("<!DOCTYPE html><html lang=\"en\" xmlns=\"http://www.w3.org/1999/xhtml\"><head>")
                .append("<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">")
                .append("<meta name=\"color-scheme\" content=\"light dark\"><meta name=\"supported-color-schemes\" content=\"light dark\">")
                .append("<title>").append(esc(subject)).append("</title>")
                .append("<link href=\"https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@500&display=swap\" rel=\"stylesheet\">")
                .append("<style>")
                .append("body{margin:0;padding:0;-webkit-text-size-adjust:100%;}")
                .append("a{color:#1f62e0;}")
                .append("@media (max-width:600px){.ox-card{padding:28px 22px !important;}.ox-h1{font-size:22px !important;line-height:30px !important;}}")
                // Clients that honour dark mode (Apple Mail, Outlook for Mac) get the graphite theme.
                .append("@media (prefers-color-scheme:dark){")
                .append(".ox-bg{background:#0d0f12 !important;}.ox-card{background:#181b21 !important;border-color:#262a33 !important;}")
                .append(".ox-fg{color:#e8ebf0 !important;}.ox-muted{color:#8b93a1 !important;}.ox-link{color:#6f9df7 !important;}")
                .append(".ox-quote{background:#121418 !important;}.ox-rule{border-color:#262a33 !important;}.ox-word{color:#e8ebf0 !important;}}")
                .append("</style></head>")
                .append("<body class=\"ox-bg\" style=\"margin:0;padding:0;background:#f2f4f7;\">");

        // Inbox preview line, hidden in the body.
        if (preheader != null) {
            h.append("<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;\">")
                    .append(esc(preheader)).append("&#8199;&#65279;&#847;".repeat(30)).append("</div>");
        }

        h.append("<table role=\"presentation\" class=\"ox-bg\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f2f4f7;\">")
                .append("<tr><td align=\"center\" style=\"padding:40px 16px 48px;\">")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:560px;\">");

        // Wordmark
        h.append("<tr><td style=\"padding:0 4px 20px;font-family:").append(FONT).append(";font-size:18px;line-height:24px;font-weight:600;letter-spacing:-0.01em;\">")
                .append("<span style=\"color:#266df0;\">//</span> <span class=\"ox-word\" style=\"color:#12141a;\">Orvix</span></td></tr>");

        // Card
        h.append("<tr><td class=\"ox-card\" style=\"background:#ffffff;border:1px solid #e4e7ec;border-radius:12px;padding:36px 36px 32px;\">");
        if (eyebrow != null) {
            h.append("<p class=\"ox-muted\" style=\"margin:0 0 12px;font-family:").append(MONO)
                    .append(";font-size:12px;line-height:16px;font-weight:500;color:#5c6370;\">")
                    .append("<span style=\"color:#266df0;\">//</span> ").append(esc(eyebrow)).append("</p>");
        }
        h.append("<h1 class=\"ox-fg ox-h1\" style=\"margin:0 0 16px;font-family:").append(FONT)
                .append(";font-size:24px;line-height:32px;font-weight:600;letter-spacing:-0.02em;color:#12141a;\">")
                .append(esc(heading)).append("</h1>");
        for (String p : paragraphs) {
            h.append("<p class=\"ox-fg\" style=\"margin:0 0 16px;font-family:").append(FONT)
                    .append(";font-size:15px;line-height:24px;color:#12141a;\">").append(esc(p)).append("</p>");
        }
        if (hasQuote()) {
            h.append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:8px 0 20px;\"><tr>")
                    .append("<td class=\"ox-quote\" style=\"background:#f2f4f7;border-left:3px solid #266df0;border-radius:0 8px 8px 0;padding:14px 16px;\">")
                    .append("<p class=\"ox-muted\" style=\"margin:0 0 6px;font-family:").append(FONT)
                    .append(";font-size:12px;line-height:16px;font-weight:500;color:#5c6370;\">").append(esc(quoteLabel)).append("</p>")
                    .append("<p class=\"ox-fg\" style=\"margin:0;font-family:").append(FONT)
                    .append(";font-size:15px;line-height:24px;color:#12141a;\">").append(esc(quote.trim())).append("</p>")
                    .append("</td></tr></table>");
        }
        if (actionUrl != null) {
            String href = esc(actionUrl);
            // Bulletproof button: the colour sits on the cell, so it survives clients that drop link padding.
            h.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:8px 0 24px;\"><tr>")
                    .append("<td align=\"center\" bgcolor=\"#266df0\" style=\"border-radius:8px;background:#266df0;\">")
                    .append("<a href=\"").append(href).append("\" target=\"_blank\" style=\"display:inline-block;padding:12px 22px;font-family:").append(FONT)
                    .append(";font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;\">")
                    .append(esc(actionLabel)).append("</a></td></tr></table>");
        }
        if (note != null) {
            h.append("<p class=\"ox-muted\" style=\"margin:0 0 20px;font-family:").append(FONT)
                    .append(";font-size:13px;line-height:20px;color:#5c6370;\">").append(esc(note)).append("</p>");
        }
        if (actionUrl != null) {
            h.append("<p class=\"ox-muted ox-rule\" style=\"margin:0;padding-top:20px;border-top:1px solid #e4e7ec;font-family:").append(FONT)
                    .append(";font-size:13px;line-height:20px;color:#5c6370;\">Button not working? Paste this link into your browser:<br>")
                    .append("<a class=\"ox-link\" href=\"").append(esc(actionUrl)).append("\" target=\"_blank\" style=\"color:#1f62e0;word-break:break-all;\">")
                    .append(esc(actionUrl)).append("</a></p>");
        }
        h.append("</td></tr>");

        // Graphite footer: Orvix pages end dark, so the email does too.
        h.append("<tr><td style=\"padding-top:16px;\">")
                .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>")
                .append("<td bgcolor=\"#121418\" style=\"background:#121418;border-radius:12px;padding:24px 28px;\">")
                .append("<p style=\"margin:0 0 4px;font-family:").append(FONT).append(";font-size:15px;line-height:22px;font-weight:600;color:#e8ebf0;\">")
                .append("<span style=\"color:#266df0;\">//</span> Orvix</p>")
                .append("<p style=\"margin:0;font-family:").append(FONT).append(";font-size:13px;line-height:20px;color:#e8ebf0;\">")
                .append("Engineering is more than writing code.</p>");
        if (footnote != null) {
            h.append("<p style=\"margin:16px 0 0;font-family:").append(FONT).append(";font-size:12px;line-height:18px;color:#8b93a1;\">")
                    .append(esc(footnote)).append("</p>");
        }
        h.append("</td></tr></table></td></tr>");

        h.append("</table></td></tr></table></body></html>");
        return h.toString();
    }

    private boolean hasQuote() {
        return quote != null && !quote.isBlank();
    }

    private static String esc(String s) {
        return s == null ? "" : HtmlUtils.htmlEscape(s, "UTF-8");
    }

    public static final class Builder {
        private final String subject;
        private String preheader;
        private String eyebrow;
        private String heading;
        private final List<String> paragraphs = new ArrayList<>();
        private String quoteLabel;
        private String quote;
        private String actionLabel;
        private String actionUrl;
        private String note;
        private String footnote;

        private Builder(String subject) {
            this.subject = subject;
            this.heading = subject;
        }

        /** The grey preview line inboxes show after the subject. */
        public Builder preheader(String v) { this.preheader = v; return this; }
        /** Small mono label above the heading, e.g. "account security". */
        public Builder eyebrow(String v) { this.eyebrow = v; return this; }
        public Builder heading(String v) { this.heading = v; return this; }
        public Builder paragraph(String v) { this.paragraphs.add(v); return this; }
        public Builder quote(String label, String text) { this.quoteLabel = label; this.quote = text; return this; }
        public Builder action(String label, String url) { this.actionLabel = label; this.actionUrl = url; return this; }
        /** Small print under the button: expiry, single use. */
        public Builder note(String v) { this.note = v; return this; }
        /** Why the recipient got this email, shown in the footer. */
        public Builder footnote(String v) { this.footnote = v; return this; }

        public OrvixEmail build() { return new OrvixEmail(this); }
    }
}
