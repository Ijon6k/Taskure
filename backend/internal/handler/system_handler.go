package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/gin-gonic/gin"
)

const defaultGitHubRepo = "Ijon6k/Taskure"

type githubReleaseCache struct {
	mu        sync.Mutex
	fetchedAt time.Time
	latestTag string
	htmlURL   string
	source    string // "release" | "tag" | "none"
}

type SystemHandler struct {
	cache      githubReleaseCache
	httpClient *http.Client
}

// NewSystemHandler exposes build version metadata and GitHub release checks.
func NewSystemHandler() *SystemHandler {
	return &SystemHandler{
		httpClient: &http.Client{Timeout: 5 * time.Second},
	}
}

type versionResponse struct {
	Version         string `json:"version"`
	ImageTag        string `json:"image_tag"`
	CommitSHA       string `json:"commit_sha"`
	DisplayVersion  string `json:"display_version"`
	Repository      string `json:"repository"`
	LatestVersion   string `json:"latest_version,omitempty"`
	ReleaseURL      string `json:"release_url,omitempty"`
	UpdateAvailable bool   `json:"update_available"`
	Checked         bool   `json:"checked"`
	CheckError      string `json:"check_error,omitempty"`
}

// GetVersion handles GET /api/system/version?check=true.
func (h *SystemHandler) GetVersion(c *gin.Context) {
	appVersion := envOrDefault("APP_VERSION", "dev")
	imageTag := envOrDefault("APP_IMAGE_TAG", "dev")
	commitSHA := envOrDefault("APP_COMMIT_SHA", "local")
	repo := envOrDefault("GITHUB_REPO", defaultGitHubRepo)

	shortSHA := commitSHA
	if len(shortSHA) > 7 && shortSHA != "local" {
		shortSHA = shortSHA[:7]
	}

	res := versionResponse{
		Version:    appVersion,
		ImageTag:   imageTag,
		CommitSHA:  shortSHA,
		Repository: repo,
	}

	if c.Query("check") == "true" {
		latestTag, relURL, err := h.fetchLatestTag(repo, c.Query("refresh") == "1")
		res.Checked = true
		if err != nil {
			res.CheckError = err.Error()
		} else {
			res.LatestVersion = latestTag
			res.ReleaseURL = relURL
		}
	}

	res.DisplayVersion = formatDisplayVersion(appVersion, imageTag, shortSHA, res.LatestVersion)
	if res.LatestVersion != "" && isSemverLike(appVersion) && compareSemver(res.LatestVersion, appVersion) > 0 {
		res.UpdateAvailable = true
	}

	response.OK(c, res)
}

func (h *SystemHandler) fetchLatestTag(repo string, forceRefresh bool) (string, string, error) {
	h.cache.mu.Lock()
	if !forceRefresh && !h.cache.fetchedAt.IsZero() && time.Since(h.cache.fetchedAt) < 15*time.Minute {
		tag, url := h.cache.latestTag, h.cache.htmlURL
		h.cache.mu.Unlock()
		return tag, url, nil
	}
	h.cache.mu.Unlock()

	// 1. Try GitHub Releases API first.
	relURL := fmt.Sprintf("https://api.github.com/repos/%s/releases/latest", repo)
	if tag, htmlURL, status, err := h.getGitHubJSONTag(relURL); err == nil && status == http.StatusOK && tag != "" {
		h.storeCache(tag, htmlURL, "release")
		return tag, htmlURL, nil
	}

	// 2. Fallback to GitHub Tags API if no formal Release has been published yet.
	tagsURL := fmt.Sprintf("https://api.github.com/repos/%s/tags?per_page=1", repo)
	req, err := http.NewRequest(http.MethodGet, tagsURL, nil)
	if err != nil {
		return "", "", err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Taskure-Update-Checker")

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return "", "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", "", fmt.Errorf("GitHub API returned status %d", resp.StatusCode)
	}

	var tags []struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&tags); err != nil {
		return "", "", err
	}
	if len(tags) == 0 {
		h.storeCache("", fmt.Sprintf("https://github.com/%s/releases", repo), "none")
		return "", fmt.Sprintf("https://github.com/%s/releases", repo), nil
	}

	tagURL := fmt.Sprintf("https://github.com/%s/releases/tag/%s", repo, tags[0].Name)
	h.storeCache(tags[0].Name, tagURL, "tag")
	return tags[0].Name, tagURL, nil
}

func (h *SystemHandler) getGitHubJSONTag(apiURL string) (string, string, int, error) {
	req, err := http.NewRequest(http.MethodGet, apiURL, nil)
	if err != nil {
		return "", "", 0, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Taskure-Update-Checker")

	resp, err := h.httpClient.Do(req)
	if err != nil {
		return "", "", 0, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", "", resp.StatusCode, nil
	}
	var payload struct {
		TagName string `json:"tag_name"`
		HTMLURL string `json:"html_url"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return "", "", resp.StatusCode, err
	}
	return payload.TagName, payload.HTMLURL, resp.StatusCode, nil
}

func (h *SystemHandler) storeCache(tag, url, source string) {
	h.cache.mu.Lock()
	defer h.cache.mu.Unlock()
	h.cache.fetchedAt = time.Now()
	h.cache.latestTag = tag
	h.cache.htmlURL = url
	h.cache.source = source
}

func formatDisplayVersion(appVersion, imageTag, shortSHA, latestTag string) string {
	if imageTag == "latest" {
		if isSemverLike(appVersion) {
			return fmt.Sprintf("latest (%s)", appVersion)
		}
		if latestTag != "" {
			return fmt.Sprintf("latest (%s)", latestTag)
		}
		return "latest"
	}
	if isSemverLike(appVersion) {
		return appVersion
	}
	if shortSHA != "" && shortSHA != "local" {
		return fmt.Sprintf("%s (%s)", imageTag, shortSHA)
	}
	return imageTag
}

func isSemverLike(v string) bool {
	trimmed := strings.TrimPrefix(strings.TrimSpace(v), "v")
	parts := strings.Split(trimmed, ".")
	if len(parts) < 2 {
		return false
	}
	for _, p := range parts {
		if _, err := strconv.Atoi(strings.Split(p, "-")[0]); err != nil {
			return false
		}
	}
	return true
}

func compareSemver(a, b string) int {
	pa := parseSemverParts(a)
	pb := parseSemverParts(b)
	for i := 0; i < 3; i++ {
		if pa[i] > pb[i] {
			return 1
		}
		if pa[i] < pb[i] {
			return -1
		}
	}
	return 0
}

func parseSemverParts(v string) [3]int {
	var out [3]int
	trimmed := strings.TrimPrefix(strings.TrimSpace(v), "v")
	parts := strings.Split(trimmed, ".")
	for i := 0; i < 3 && i < len(parts); i++ {
		numStr := strings.Split(parts[i], "-")[0]
		out[i], _ = strconv.Atoi(numStr)
	}
	return out
}

func envOrDefault(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

