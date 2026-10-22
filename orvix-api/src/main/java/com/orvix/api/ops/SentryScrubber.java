package com.orvix.api.ops;

import io.sentry.Breadcrumb;
import io.sentry.Hint;
import io.sentry.SentryEvent;
import io.sentry.SentryOptions;
import io.sentry.protocol.Message;
import io.sentry.protocol.Request;
import io.sentry.protocol.SentryException;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * Last line of defence before an error report leaves the server. Orvix URLs and log lines can carry
 * bearer credentials (email-verification and password-reset tokens in paths, OAuth codes in query
 * strings, JWTs) and personal data (email addresses). Everything textual in an event or breadcrumb
 * is scrubbed, and request headers, cookies and bodies are dropped entirely.
 */
@Component
public class SentryScrubber implements SentryOptions.BeforeSendCallback, SentryOptions.BeforeBreadcrumbCallback {

    private static final Pattern[] PATTERNS = {
            Pattern.compile("(/(?:verify-email|reset-password|password-reset)/)[^/?#\\s\"']+"),
            Pattern.compile("([?&](?:token|code|state|refreshToken|refresh_token|access_token|client_secret)=)[^&#\\s\"']+"),
            Pattern.compile("(Bearer\\s+)[A-Za-z0-9._~+/=-]+"),
    };
    private static final Pattern JWT = Pattern.compile("eyJ[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]+");
    private static final Pattern EMAIL = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");

    /** Removes credentials and email addresses from free text. */
    public static String scrub(String text) {
        if (text == null || text.isEmpty()) return text;
        String out = text;
        for (Pattern p : PATTERNS) out = p.matcher(out).replaceAll("$1[redacted]");
        out = JWT.matcher(out).replaceAll("[jwt]");
        return EMAIL.matcher(out).replaceAll("[email]");
    }

    @Override
    public SentryEvent execute(SentryEvent event, Hint hint) {
        Request request = event.getRequest();
        if (request != null) {
            request.setUrl(scrub(request.getUrl()));
            request.setQueryString(scrub(request.getQueryString()));
            request.setHeaders(null);
            request.setCookies(null);
            request.setData(null);
            request.setEnvs(null);
            request.setOthers(null);
        }
        event.setUser(null);
        Message message = event.getMessage();
        if (message != null) {
            message.setMessage(scrub(message.getMessage()));
            message.setFormatted(scrub(message.getFormatted()));
            if (message.getParams() != null) message.setParams(message.getParams().stream().map(SentryScrubber::scrub).toList());
        }
        if (event.getExceptions() != null) {
            for (SentryException e : event.getExceptions()) e.setValue(scrub(e.getValue()));
        }
        if (event.getBreadcrumbs() != null) {
            event.getBreadcrumbs().forEach(this::scrubBreadcrumb);
        }
        if (event.getTransaction() != null) event.setTransaction(scrub(event.getTransaction()));
        return event;
    }

    @Override
    public Breadcrumb execute(Breadcrumb breadcrumb, Hint hint) {
        scrubBreadcrumb(breadcrumb);
        return breadcrumb;
    }

    private void scrubBreadcrumb(Breadcrumb b) {
        b.setMessage(scrub(b.getMessage()));
        Map<String, Object> data = b.getData();
        if (data != null) {
            data.replaceAll((k, v) -> v instanceof String s ? scrub(s) : v);
        }
    }
}
