package service

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

var ErrProviderForbidden = errors.New("not authorized to access this provider")

type DecryptedProvider struct {
	ID       string         `json:"id"`
	Provider string         `json:"provider"`
	APIKey   string         `json:"api_key"`
	Endpoint string         `json:"endpoint"`
	Model    string         `json:"model"`
	Config   datatypes.JSON `json:"config"`
}

type ProviderService interface {
	List() ([]models.ProviderConfig, error)
	ListForUser(userID string, isAdmin bool) ([]models.ProviderConfig, error)
	Get(id string) (*models.ProviderConfig, error)
	GetDefault() (id string, provider string, apiKey string, endpoint string, model string, err error)
	GetDecrypted(id string) (provider string, apiKey string, endpoint string, model string, err error)
	GetDefaultFull() (*DecryptedProvider, error)
	GetDefaultForUser(userID string, isAdmin bool) (*DecryptedProvider, error)
	GetDecryptedFull(id string) (*DecryptedProvider, error)
	GetDecryptedForUser(id string, userID string, isAdmin bool) (*DecryptedProvider, error)
	Create(req CreateProviderRequest) (*models.ProviderConfig, error)
	Update(id string, req UpdateProviderRequest) (*models.ProviderConfig, error)
	UpdateForUser(id string, userID string, isAdmin bool, req UpdateProviderRequest) (*models.ProviderConfig, error)
	Delete(id string) error
	DeleteForUser(id string, userID string, isAdmin bool) error
	Test(req TestProviderRequest) error
}

type CreateProviderRequest struct {
	UserID    *string         `json:"-"`
	Provider  string          `json:"provider" binding:"required"`
	APIKey    string          `json:"api_key" binding:"required"`
	Endpoint  string          `json:"endpoint,omitempty"`
	Model     string          `json:"model" binding:"required"`
	Config    json.RawMessage `json:"config,omitempty"`
	IsDefault bool            `json:"is_default,omitempty"`
	IsShared  bool            `json:"is_shared,omitempty"`
}

type UpdateProviderRequest struct {
	Provider  *string         `json:"provider,omitempty"`
	APIKey    *string         `json:"api_key,omitempty"`
	Endpoint  *string         `json:"endpoint,omitempty"`
	Model     *string         `json:"model,omitempty"`
	Config    json.RawMessage `json:"config,omitempty"`
	IsDefault *bool           `json:"is_default,omitempty"`
	IsShared  *bool           `json:"is_shared,omitempty"`
}

type TestProviderRequest struct {
	Provider string `json:"provider" binding:"required"`
	APIKey   string `json:"api_key" binding:"required"`
	Endpoint string `json:"endpoint,omitempty"`
	Model    string `json:"model,omitempty"`
}

type providerService struct {
	repo          repository.ProviderRepository
	key           []byte
	aiServiceURL  string
	internalToken string
	allowLocal    bool
}

func NewProviderService(repo repository.ProviderRepository, encryptionKey string) (ProviderService, error) {
	return NewProviderServiceWithConfig(repo, encryptionKey, "", "", true)
}

func NewProviderServiceWithAI(repo repository.ProviderRepository, encryptionKey, aiServiceURL string) (ProviderService, error) {
	return NewProviderServiceWithConfig(repo, encryptionKey, aiServiceURL, "", true)
}

func NewProviderServiceWithConfig(repo repository.ProviderRepository, encryptionKey, aiServiceURL, internalToken string, allowLocal bool) (ProviderService, error) {
	if encryptionKey == "" {
		encryptionKey = "dev-encryption-key-32-bytes!!"
		log.Println("WARNING: ENCRYPTION_KEY not set, using development fallback key — provider operations will not be secure")
	}
	hash := sha256.Sum256([]byte(encryptionKey))
	if aiServiceURL == "" {
		aiServiceURL = "http://ai:5000"
	}
	return &providerService{
		repo:          repo,
		key:           hash[:],
		aiServiceURL:  aiServiceURL,
		internalToken: internalToken,
		allowLocal:    allowLocal,
	}, nil
}

func canAccessProvider(cfg models.ProviderConfig, userID string, _ bool) bool {
	if cfg.IsShared {
		return true
	}
	return cfg.UserID != nil && *cfg.UserID == userID
}

func canModifyProvider(cfg models.ProviderConfig, userID string, _ bool) bool {
	return cfg.UserID != nil && *cfg.UserID == userID
}

func (s *providerService) List() ([]models.ProviderConfig, error) {
	configs, err := s.repo.List()
	if err != nil {
		return nil, err
	}
	for i := range configs {
		configs[i].APIKeyEncrypted = ""
	}
	return configs, nil
}

func (s *providerService) ListForUser(userID string, isAdmin bool) ([]models.ProviderConfig, error) {
	configs, err := s.repo.List()
	if err != nil {
		return nil, err
	}
	filtered := make([]models.ProviderConfig, 0, len(configs))
	for _, cfg := range configs {
		if canAccessProvider(cfg, userID, isAdmin) {
			cfg.APIKeyEncrypted = ""
			filtered = append(filtered, cfg)
		}
	}
	return filtered, nil
}

func (s *providerService) Get(id string) (*models.ProviderConfig, error) {
	cfg, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	cfg.APIKeyEncrypted = ""
	return cfg, nil
}

// GetDefault returns the decrypted default provider (is_default = true), used
// when the UI sends no explicit provider_id.
func (s *providerService) GetDefault() (string, string, string, string, string, error) {
	full, err := s.GetDefaultFull()
	if err != nil {
		return "", "", "", "", "", err
	}
	return full.ID, full.Provider, full.APIKey, full.Endpoint, full.Model, nil
}

func (s *providerService) GetDefaultFull() (*DecryptedProvider, error) {
	return s.GetDefaultForUser("", true)
}

func (s *providerService) GetDefaultForUser(userID string, isAdmin bool) (*DecryptedProvider, error) {
	configs, err := s.repo.List()
	if err != nil {
		return nil, err
	}
	// Prefer user's own default first, then shared default.
	var fallback *models.ProviderConfig
	for i := range configs {
		cfg := configs[i]
		if !canAccessProvider(cfg, userID, isAdmin) {
			continue
		}
		if cfg.IsDefault {
			if cfg.UserID != nil && *cfg.UserID == userID {
				return s.decryptConfig(&cfg)
			}
			if fallback == nil {
				c := cfg
				fallback = &c
			}
		}
	}
	if fallback != nil {
		return s.decryptConfig(fallback)
	}
	return nil, gorm.ErrRecordNotFound
}

func (s *providerService) decryptConfig(cfg *models.ProviderConfig) (*DecryptedProvider, error) {
	key, err := s.decryptAPIKey(cfg.APIKeyEncrypted)
	if err != nil {
		return nil, fmt.Errorf("failed to decrypt provider key: %w", err)
	}
	return &DecryptedProvider{
		ID:       cfg.ID,
		Provider: cfg.Provider,
		APIKey:   key,
		Endpoint: cfg.Endpoint,
		Model:    cfg.Model,
		Config:   cfg.Config,
	}, nil
}

func (s *providerService) GetDecrypted(id string) (string, string, string, string, error) {
	full, err := s.GetDecryptedFull(id)
	if err != nil {
		return "", "", "", "", err
	}
	return full.Provider, full.APIKey, full.Endpoint, full.Model, nil
}

func (s *providerService) GetDecryptedFull(id string) (*DecryptedProvider, error) {
	cfg, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	return s.decryptConfig(cfg)
}

func (s *providerService) GetDecryptedForUser(id string, userID string, isAdmin bool) (*DecryptedProvider, error) {
	cfg, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	if !canAccessProvider(*cfg, userID, isAdmin) {
		return nil, ErrProviderForbidden
	}
	return s.decryptConfig(cfg)
}

func (s *providerService) Create(req CreateProviderRequest) (*models.ProviderConfig, error) {
	if err := util.ValidateEndpointURL(req.Endpoint, s.allowLocal); err != nil {
		return nil, err
	}

	encrypted, err := s.encryptAPIKey(req.APIKey)
	if err != nil {
		return nil, fmt.Errorf("failed to encrypt API key: %w", err)
	}

	cfg := models.ProviderConfig{
		UserID:          req.UserID,
		Provider:        req.Provider,
		APIKeyEncrypted: encrypted,
		Endpoint:        strings.TrimSpace(req.Endpoint),
		Model:           req.Model,
		IsDefault:       req.IsDefault,
		IsShared:        req.IsShared,
	}
	if req.Config != nil {
		cfg.Config = datatypes.JSON(req.Config)
	}

	if err := s.repo.Create(&cfg); err != nil {
		return nil, err
	}
	cfg.APIKeyEncrypted = ""
	return &cfg, nil
}

func (s *providerService) Update(id string, req UpdateProviderRequest) (*models.ProviderConfig, error) {
	return s.UpdateForUser(id, "", true, req)
}

func (s *providerService) UpdateForUser(id string, userID string, isAdmin bool, req UpdateProviderRequest) (*models.ProviderConfig, error) {
	cfg, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	if !canModifyProvider(*cfg, userID, isAdmin) {
		return nil, ErrProviderForbidden
	}

	updates := make(map[string]interface{})
	if req.Provider != nil {
		updates["provider"] = *req.Provider
	}
	if req.APIKey != nil && strings.TrimSpace(*req.APIKey) != "" {
		encrypted, err := s.encryptAPIKey(*req.APIKey)
		if err != nil {
			return nil, fmt.Errorf("failed to encrypt API key: %w", err)
		}
		updates["api_key_encrypted"] = encrypted
	}
	if req.Endpoint != nil {
		if err := util.ValidateEndpointURL(*req.Endpoint, s.allowLocal); err != nil {
			return nil, err
		}
		updates["endpoint"] = strings.TrimSpace(*req.Endpoint)
	}
	if req.Model != nil {
		updates["model"] = *req.Model
	}
	if req.Config != nil {
		updates["config"] = datatypes.JSON(req.Config)
	}
	if req.IsDefault != nil {
		updates["is_default"] = *req.IsDefault
	}
	if req.IsShared != nil && isAdmin {
		updates["is_shared"] = *req.IsShared
	}

	if len(updates) == 0 {
		cfg.APIKeyEncrypted = ""
		return cfg, nil
	}

	if err := s.repo.Update(id, updates); err != nil {
		return nil, err
	}

	updated, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	updated.APIKeyEncrypted = ""
	return updated, nil
}

func (s *providerService) Delete(id string) error {
	return s.repo.Delete(id)
}

func (s *providerService) DeleteForUser(id string, userID string, isAdmin bool) error {
	cfg, err := s.repo.FindByID(id)
	if err != nil {
		return err
	}
	if !canModifyProvider(*cfg, userID, isAdmin) {
		return ErrProviderForbidden
	}
	return s.repo.Delete(id)
}

// NormalizeProviderName maps stored provider labels ("Custom", "OpenAI",
// "Anthropic", …) to the AI service enum ("openai" | "anthropic").
// Anything that isn't explicitly Anthropic is treated as an OpenAI-compatible
// endpoint (OpenAI, Azure, Ollama, LM Studio, OpenRouter, custom proxies…).
func NormalizeProviderName(provider string) string {
	lower := strings.ToLower(provider)
	if strings.Contains(lower, "anthropic") || strings.Contains(lower, "claude") {
		return "anthropic"
	}
	return "openai"
}

func (s *providerService) Test(req TestProviderRequest) error {
	if err := util.ValidateEndpointURL(req.Endpoint, s.allowLocal); err != nil {
		return err
	}

	body, err := json.Marshal(map[string]string{
		"provider": NormalizeProviderName(req.Provider),
		"api_key":  req.APIKey,
		"endpoint": strings.TrimSpace(req.Endpoint),
		"model":    req.Model,
	})
	if err != nil {
		return fmt.Errorf("failed to encode test request")
	}

	client := &http.Client{Timeout: 30 * time.Second}
	httpReq, err := http.NewRequest(
		"POST", s.aiServiceURL+"/api/ai/providers/test", bytes.NewReader(body),
	)
	if err != nil {
		return fmt.Errorf("invalid test request")
	}
	httpReq.Header.Set("Content-Type", "application/json")
	if s.internalToken != "" {
		httpReq.Header.Set("X-Internal-Token", s.internalToken)
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return fmt.Errorf("AI service is currently unreachable")
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		return nil
	}

	rawBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	var errPayload struct {
		Detail string `json:"detail"`
		Error  string `json:"error"`
	}
	if json.Unmarshal(rawBody, &errPayload) == nil {
		if errPayload.Detail != "" {
			return fmt.Errorf("%s", errPayload.Detail)
		}
		if errPayload.Error != "" {
			return fmt.Errorf("%s", errPayload.Error)
		}
	}

	return fmt.Errorf("provider connection test failed (status %d)", resp.StatusCode)
}

func (s *providerService) encryptAPIKey(key string) (string, error) {
	block, err := aes.NewCipher(s.key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	ciphertext := gcm.Seal(nonce, nonce, []byte(key), nil)
	return hex.EncodeToString(ciphertext), nil
}

func (s *providerService) decryptAPIKey(encrypted string) (string, error) {
	data, err := hex.DecodeString(encrypted)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(s.key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonceSize := gcm.NonceSize()
	if len(data) < nonceSize {
		return "", errors.New("ciphertext too short")
	}
	nonce, ciphertext := data[:nonceSize], data[nonceSize:]
	plain, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}
