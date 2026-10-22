package com.orvix.api.github.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class GitHubApiClientImpl implements GitHubApiClient {

    private final RestTemplate restTemplate;
    private final String clientId;
    private final String clientSecret;

    public GitHubApiClientImpl(RestTemplate restTemplate,
                               @Value("${github.client-id:orvix-dev-client-id}") String clientId,
                               @Value("${github.client-secret:orvix-dev-client-secret}") String clientSecret) {
        this.restTemplate = restTemplate;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
    }

    @Override
    public String exchangeCodeForToken(String code) {
        String tokenUrl = "https://github.com/login/oauth/access_token";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));

        Map<String, String> body = Map.of(
            "client_id", clientId,
            "client_secret", clientSecret,
            "code", code
        );

        HttpEntity<Map<String, String>> request = new HttpEntity<>(body, headers);
        ResponseEntity<Map> response = restTemplate.postForEntity(tokenUrl, request, Map.class);

        if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
            String accessToken = (String) response.getBody().get("access_token");
            if (accessToken != null && !accessToken.isEmpty()) {
                return accessToken;
            }
            String error = (String) response.getBody().get("error_description");
            throw new RuntimeException("GitHub OAuth failed: " + (error != null ? error : "No access token returned"));
        }
        throw new RuntimeException("Failed to exchange code for GitHub token. HTTP status: " + response.getStatusCode());
    }

    @Override
    public GitHubUserProfile fetchUserProfile(String accessToken) {
        String url = "https://api.github.com/user";

        HttpHeaders headers = createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, request, Map.class);
        if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
            Map body = response.getBody();
            Number idNum = (Number) body.get("id");
            String login = (String) body.get("login");
            String avatarUrl = (String) body.get("avatar_url");
            String htmlUrl = (String) body.get("html_url");
            String name = (String) body.get("name");
            String email = (String) body.get("email");

            return new GitHubUserProfile(
                idNum != null ? idNum.longValue() : 0L,
                login,
                avatarUrl,
                htmlUrl,
                name,
                email
            );
        }
        throw new RuntimeException("Failed to fetch GitHub user profile");
    }

    @Override
    public String fetchVerifiedPrimaryEmail(String accessToken) {
        HttpEntity<Void> request = new HttpEntity<>(createAuthHeaders(accessToken));
        ResponseEntity<List> response = restTemplate.exchange("https://api.github.com/user/emails", HttpMethod.GET, request, List.class);
        if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
            for (Object obj : response.getBody()) {
                if (obj instanceof Map map && Boolean.TRUE.equals(map.get("primary")) && Boolean.TRUE.equals(map.get("verified"))) {
                    return (String) map.get("email");
                }
            }
        }
        return null;
    }

    @Override
    public List<GitHubUserRepo> fetchUserRepositories(String accessToken) {
        String url = "https://api.github.com/user/repos?per_page=100&sort=updated";

        HttpHeaders headers = createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        ResponseEntity<List> response = restTemplate.exchange(url, HttpMethod.GET, request, List.class);
        if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
            List<GitHubUserRepo> result = new ArrayList<>();
            for (Object obj : response.getBody()) {
                if (obj instanceof Map map) {
                    Number idNum = (Number) map.get("id");
                    String name = (String) map.get("name");
                    String fullName = (String) map.get("full_name");
                    String defaultBranch = (String) map.getOrDefault("default_branch", "main");
                    Boolean isPrivate = (Boolean) map.getOrDefault("private", false);
                    String htmlUrl = (String) map.get("html_url");
                    String updatedAt = (String) map.get("updated_at");

                    String ownerLogin = "";
                    if (map.get("owner") instanceof Map ownerMap) {
                        ownerLogin = (String) ownerMap.get("login");
                    }

                    result.add(new GitHubUserRepo(
                        idNum != null ? idNum.longValue() : 0L,
                        name,
                        fullName,
                        ownerLogin,
                        defaultBranch,
                        Boolean.TRUE.equals(isPrivate),
                        htmlUrl,
                        updatedAt
                    ));
                }
            }
            return result;
        }
        return Collections.emptyList();
    }

    @Override
    public GitHubPRDetails fetchPullRequest(String accessToken, String owner, String repo, int pullNumber) {
        String url = String.format("https://api.github.com/repos/%s/%s/pulls/%d", owner, repo, pullNumber);

        HttpHeaders headers = createAuthHeaders(accessToken);
        HttpEntity<Void> request = new HttpEntity<>(headers);

        try {
            ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, request, Map.class);
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map body = response.getBody();
                Number idNum = (Number) body.get("id");
                Number numberNum = (Number) body.get("number");
                String title = (String) body.get("title");
                String description = (String) body.get("body");
                String htmlUrl = (String) body.get("html_url");
                String state = (String) body.get("state");
                Boolean merged = (Boolean) body.getOrDefault("merged", false);

                String sourceBranch = "";
                if (body.get("head") instanceof Map headMap) {
                    sourceBranch = (String) headMap.get("ref");
                }

                String targetBranch = "";
                if (body.get("base") instanceof Map baseMap) {
                    targetBranch = (String) baseMap.get("ref");
                }

                String authorLogin = "";
                if (body.get("user") instanceof Map userMap) {
                    authorLogin = (String) userMap.get("login");
                }

                return new GitHubPRDetails(
                    idNum != null ? idNum.longValue() : 0L,
                    numberNum != null ? numberNum.intValue() : pullNumber,
                    title,
                    description,
                    htmlUrl,
                    sourceBranch,
                    targetBranch,
                    authorLogin,
                    state,
                    Boolean.TRUE.equals(merged)
                );
            }
        } catch (Exception e) {
            throw new RuntimeException(String.format("Failed to fetch PR #%d for repository %s/%s: %s", pullNumber, owner, repo, e.getMessage()), e);
        }
        throw new RuntimeException(String.format("PR #%d not found in repository %s/%s", pullNumber, owner, repo));
    }

    @Override
    public List<GitHubPRFile> fetchPullRequestFiles(String accessToken, String owner, String repo, int pullNumber, int maxFiles) {
        String url = String.format("https://api.github.com/repos/%s/%s/pulls/%d/files?per_page=%d",
                owner, repo, pullNumber, Math.min(Math.max(maxFiles, 1), 100));
        HttpEntity<Void> request = new HttpEntity<>(createAuthHeaders(accessToken));
        ResponseEntity<List> response = restTemplate.exchange(url, HttpMethod.GET, request, List.class);
        List<GitHubPRFile> files = new ArrayList<>();
        if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
            for (Object item : response.getBody()) {
                if (!(item instanceof Map file)) continue;
                Number additions = (Number) file.get("additions");
                Number deletions = (Number) file.get("deletions");
                files.add(new GitHubPRFile(
                        (String) file.get("filename"),
                        (String) file.get("status"),
                        additions != null ? additions.intValue() : 0,
                        deletions != null ? deletions.intValue() : 0,
                        (String) file.get("patch")));
            }
        }
        return files;
    }

    private HttpHeaders createAuthHeaders(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        headers.set("User-Agent", "Orvix-Platform");
        return headers;
    }
}
