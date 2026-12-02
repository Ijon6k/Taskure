// Package config loads configuration from environment variables.
package config

import (
	"log"
	"os"
	"strconv"
)

// Config holds runtime configuration loaded from env vars.
type Config struct {
	AppEnv       string
	APIHost      string
	APIPort      string
	JWTSecret    string
	JWTExpiryHrs int
	CORSOrigins  string
	CookieSecure bool
	StrictSecrets bool

	PostgresHost     string
	PostgresPort     string
	PostgresUser     string
	PostgresPassword string
	PostgresDB       string

	MinIOEndpoint  string
	MinIOUser      string
	MinIOPassword  string
	MinIOBucket    string
	MinIOPublicURL string
	MinIOUseSSL    bool

	OpenAIKey          string
	AnthropicKey       string
	EncryptionKey      string
	InternalToken      string
	AllowLocalLLMHosts bool

	AdminEmail    string
	AdminPassword string

	// VariantWorkers is the number of concurrent background image-variant
	// workers. Each holds the decoded bitmap of one image, so keep this small
	// relative to the container memory limit.
	VariantWorkers int

	AIServiceURL string
}

var weakSecretValues = map[string]bool{
	"":                                             true,
	"changeme":                                     true,
	"changeme-use-a-long-random-secret-min-32-chars": true,
	"dev-encryption-key-32-bytes!!":                true,
}

// Load reads configuration from env vars, falling back to defaults.
func Load() Config {
	cfg := Config{
		AppEnv:        getenv("APP_ENV", "development"),
		APIHost:       getenv("API_HOST", "0.0.0.0"),
		APIPort:       getenv("API_PORT", "4000"),
		JWTSecret:     getenv("JWT_SECRET", "changeme-use-a-long-random-secret-min-32-chars"),
		JWTExpiryHrs:  72,
		CORSOrigins:   getenv("API_CORS_ORIGINS", "http://localhost:3000,http://localhost:8080,http://localhost:1106"),
		CookieSecure:  getenv("COOKIE_SECURE", "false") == "true",
		StrictSecrets: getenv("STRICT_SECRETS", "false") == "true",

		PostgresHost:     getenv("POSTGRES_HOST", "localhost"),
		PostgresPort:     getenv("POSTGRES_PORT", "5432"),
		PostgresUser:     getenv("POSTGRES_USER", "kanban"),
		PostgresPassword: getenv("POSTGRES_PASSWORD", "changeme"),
		PostgresDB:       getenv("POSTGRES_DB", "kanban"),

		MinIOEndpoint:  getenvFirst([]string{"S3_ENDPOINT", "SEAWEEDFS_ENDPOINT", "MINIO_ENDPOINT"}, "seaweedfs:9000"),
		MinIOUser:      getenvFirst([]string{"S3_ACCESS_KEY", "SEAWEEDFS_ACCESS_KEY", "MINIO_ACCESS_KEY", "MINIO_ROOT_USER", "MINIO_USER", "AWS_ACCESS_KEY_ID"}, "seaweedadmin"),
		MinIOPassword:  getenvFirst([]string{"S3_SECRET_KEY", "SEAWEEDFS_SECRET_KEY", "MINIO_SECRET_KEY", "MINIO_ROOT_PASSWORD", "MINIO_PASSWORD", "AWS_SECRET_ACCESS_KEY"}, "seaweedadmin"),
		MinIOBucket:    getenvFirst([]string{"S3_BUCKET", "SEAWEEDFS_BUCKET", "MINIO_BUCKET"}, "kanban-uploads"),
		MinIOPublicURL: getenvFirst([]string{"S3_PUBLIC_URL", "MINIO_PUBLIC_URL"}, "/storage/kanban-uploads"),
		MinIOUseSSL:    getenvFirst([]string{"S3_USE_SSL", "MINIO_USE_SSL"}, "false") == "true",

		OpenAIKey:          getenv("OPENAI_API_KEY", ""),
		AnthropicKey:       getenv("ANTHROPIC_API_KEY", ""),
		EncryptionKey:      getenv("ENCRYPTION_KEY", ""),
		InternalToken:      getenv("INTERNAL_SERVICE_TOKEN", "taskure-internal-dev-token"),
		AllowLocalLLMHosts: getenv("ALLOW_LOCAL_LLM_HOSTS", "true") == "true",

		AdminEmail:    getenv("ADMIN_EMAIL", ""),
		AdminPassword: getenv("ADMIN_PASSWORD", ""),

		VariantWorkers: 2,
		AIServiceURL:   getenv("AI_SERVICE_URL", "http://ai:5000"),
	}
	if v := os.Getenv("VARIANT_WORKERS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			cfg.VariantWorkers = n
		}
	}

	if cfg.AppEnv == "production" {
		if weakSecretValues[cfg.JWTSecret] || len(cfg.JWTSecret) < 32 {
			msg := "SECURITY WARNING: JWT_SECRET is default or shorter than 32 chars; set a strong random JWT_SECRET in .env"
			if cfg.StrictSecrets {
				log.Fatal(msg)
			}
			log.Println(msg)
		}
		if weakSecretValues[cfg.EncryptionKey] {
			msg := "SECURITY WARNING: ENCRYPTION_KEY is unset or using the development fallback; set a random 32-char ENCRYPTION_KEY in .env"
			if cfg.StrictSecrets {
				log.Fatal(msg)
			}
			log.Println(msg)
		}
		if cfg.InternalToken == "taskure-internal-dev-token" {
			msg := "SECURITY WARNING: INTERNAL_SERVICE_TOKEN is using the default dev token; set a random secret in .env"
			if cfg.StrictSecrets {
				log.Fatal(msg)
			}
			log.Println(msg)
		}
	}

	return cfg
}

// PostgresDSN returns a postgres connection string suitable for GORM.
func (c Config) PostgresDSN() string {
	return "host=" + c.PostgresHost +
		" port=" + c.PostgresPort +
		" user=" + c.PostgresUser +
		" password=" + c.PostgresPassword +
		" dbname=" + c.PostgresDB +
		" sslmode=disable TimeZone=UTC"
}

// getenv reads an env var, falling back to the given default when unset or empty.
func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// getenvFirst reads the first non-empty value from a list of env vars.
func getenvFirst(keys []string, fallback string) string {
	for _, key := range keys {
		if v := os.Getenv(key); v != "" {
			return v
		}
	}
	return fallback
}
