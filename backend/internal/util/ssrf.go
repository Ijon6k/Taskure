package util

import (
	"errors"
	"fmt"
	"net"
	"net/url"
	"strings"
)

var (
	ErrInvalidEndpoint = errors.New("invalid provider endpoint URL")
	ErrBlockedEndpoint = errors.New("provider endpoint targets a blocked internal or metadata address")
)

var blockedServiceHosts = map[string]bool{
	"postgres":                true,
	"kanban-postgres":         true,
	"kanban-postgres-dev":     true,
	"seaweedfs":               true,
	"kanban-seaweedfs":        true,
	"kanban-seaweedfs-dev":    true,
	"api":                     true,
	"kanban-api":              true,
	"kanban-api-dev":          true,
	"ai":                      true,
	"kanban-ai":               true,
	"kanban-ai-dev":           true,
	"caddy":                   true,
	"web":                     true,
	"redis":                   true,
	"metadata":                true,
	"metadata.google.internal": true,
	"metadata.goog":           true,
}

// ValidateEndpointURL validates an external LLM provider base URL against SSRF.
// Empty endpoints are allowed (the provider SDK uses its official default).
// Cloud metadata and internal container service hostnames are always blocked.
// Private/loopback IPs are only allowed when allowLocal is true (e.g. Ollama/LM Studio).
func ValidateEndpointURL(rawURL string, allowLocal bool) error {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" {
		return nil
	}

	parsed, err := url.Parse(trimmed)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrInvalidEndpoint, err)
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return fmt.Errorf("%w: only http and https schemes are allowed", ErrInvalidEndpoint)
	}
	if parsed.User != nil {
		return fmt.Errorf("%w: embedded credentials are not allowed", ErrInvalidEndpoint)
	}

	host := strings.ToLower(parsed.Hostname())
	if host == "" {
		return fmt.Errorf("%w: missing hostname", ErrInvalidEndpoint)
	}

	if blockedServiceHosts[host] {
		return ErrBlockedEndpoint
	}

	// Literal IP check
	if ip := net.ParseIP(host); ip != nil {
		if isMetadataOrLinkLocal(ip) {
			return ErrBlockedEndpoint
		}
		if !allowLocal && isPrivateOrLoopback(ip) {
			return ErrBlockedEndpoint
		}
		return nil
	}

	if !allowLocal && (host == "localhost" || host == "host.docker.internal" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal")) {
		return ErrBlockedEndpoint
	}

	// Resolve DNS (best effort: if host cannot resolve in offline test envs, allow non-private names unless IP resolves to blocked range)
	if addrs, err := net.LookupIP(host); err == nil {
		for _, ip := range addrs {
			if isMetadataOrLinkLocal(ip) {
				return ErrBlockedEndpoint
			}
			if !allowLocal && isPrivateOrLoopback(ip) {
				return ErrBlockedEndpoint
			}
		}
	}

	return nil
}

func isMetadataOrLinkLocal(ip net.IP) bool {
	return ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified()
}

func isPrivateOrLoopback(ip net.IP) bool {
	return ip.IsLoopback() || ip.IsPrivate()
}

