package com.orvix.api.starter;

import java.util.Locale;

/**
 * The starter templates Orvix can generate. A ticket's template is chosen from its repository's
 * language (e.g. "Go 1.23", "TypeScript 5.5", "Python 3.12"); unknown languages fall back to Python.
 */
public enum StarterLanguage {
    PYTHON("Python"),
    GO("Go"),
    TYPESCRIPT("TypeScript"),
    JAVA("Java"),
    KOTLIN("Kotlin"),
    RUST("Rust"),
    CPP("C++");

    private final String label;

    StarterLanguage(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    public static StarterLanguage detect(String language, String framework) {
        String l = ((language == null ? "" : language) + " " + (framework == null ? "" : framework)).toLowerCase(Locale.ROOT);
        // Order matters: "Kotlin" and "TypeScript" must win over the substrings "java"/"script".
        if (l.contains("kotlin")) return KOTLIN;
        if (l.contains("typescript") || l.contains("node")) return TYPESCRIPT;
        if (l.contains("java")) return JAVA;
        if (l.contains("rust")) return RUST;
        if (l.contains("c++") || l.contains("cpp")) return CPP;
        if (l.matches(".*\\bgo\\b.*") || l.contains("golang")) return GO;
        return PYTHON;
    }
}
