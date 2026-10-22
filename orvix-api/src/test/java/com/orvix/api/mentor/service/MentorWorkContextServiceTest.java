package com.orvix.api.mentor.service;

import com.orvix.api.github.service.GitHubApiClient.GitHubPRFile;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class MentorWorkContextServiceTest {

    @Test
    void formatsEachChangedFileAsADiff() {
        String diff = MentorWorkContextService.formatDiff(List.of(
                new GitHubPRFile("src/Charge.java", "modified", 3, 1, "@@ -1 +1,3 @@\n-old\n+new"),
                new GitHubPRFile("logo.png", "added", 0, 0, null)));
        assertTrue(diff.contains("### src/Charge.java (modified, +3 -1)\n```diff\n@@ -1 +1,3 @@\n-old\n+new\n```"));
        assertTrue(diff.contains("### logo.png (added, +0 -0)\n(no textual diff"));
    }

    @Test
    void namesWhatDoesNotFitInsteadOfDroppingItSilently() {
        String big = "+x\n".repeat(MentorWorkContextService.MAX_PATCH_CHARS_PER_FILE / 3);
        List<GitHubPRFile> files = java.util.stream.IntStream.range(0, 8)
                .mapToObj(i -> new GitHubPRFile("File" + i + ".java", "modified", 1, 0, big))
                .toList();
        String diff = MentorWorkContextService.formatDiff(files);
        assertTrue(diff.length() < MentorWorkContextService.MAX_DIFF_CHARS + 2_000);
        assertTrue(diff.contains("Not shown (size limit): File"));
        assertTrue(diff.contains("File7.java"));
    }

    @Test
    void cutsOffAnOversizedFileAndSaysSo() {
        String huge = "+y\n".repeat(MentorWorkContextService.MAX_PATCH_CHARS_PER_FILE);
        String diff = MentorWorkContextService.formatDiff(List.of(new GitHubPRFile("Big.java", "added", 1, 0, huge)));
        assertTrue(diff.contains("(this file's diff is cut off after"));
    }
}
