package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"time"
)

type AIService interface {
	ProxyChat(messages []ChatMessage, mode string, projectID string, providerConfig map[string]interface{}) (*http.Response, error)
	ProxySearch(query string, projectID string) (*http.Response, error)
	ProxyEmbed(text string, apiKey string, endpoint string) ([]float64, error)
	GetContextBudget(projectID string) (map[string]interface{}, error)
}

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type aiService struct {
	client        *http.Client
	streamClient  *http.Client
	baseURL       string
	internalToken string
}

func NewAIService(aiServiceURL string, internalToken ...string) AIService {
	if aiServiceURL == "" {
		aiServiceURL = "http://ai:5000"
	}
	tok := ""
	if len(internalToken) > 0 {
		tok = internalToken[0]
	}
	// Streaming client has no total request timeout so long planning/agent SSE
	// runs are not killed mid-stream; it still bounds dial and response headers.
	streamTransport := &http.Transport{
		DialContext: (&net.Dialer{
			Timeout:   10 * time.Second,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		ResponseHeaderTimeout: 60 * time.Second,
		IdleConnTimeout:       90 * time.Second,
	}
	return &aiService{
		client:        &http.Client{Timeout: 30 * time.Second},
		streamClient:  &http.Client{Transport: streamTransport},
		baseURL:       aiServiceURL,
		internalToken: tok,
	}
}

func (s *aiService) attachHeaders(req *http.Request) {
	req.Header.Set("Content-Type", "application/json")
	if s.internalToken != "" {
		req.Header.Set("X-Internal-Token", s.internalToken)
	}
}

func (s *aiService) ProxyChat(messages []ChatMessage, mode string, projectID string, providerConfig map[string]interface{}) (*http.Response, error) {
	body := map[string]interface{}{
		"messages":   messages,
		"project_id": projectID,
	}
	for k, v := range providerConfig {
		body[k] = v
	}

	targetURL := fmt.Sprintf("%s/api/ai/%s", s.baseURL, url.PathEscape(mode))
	jsonBody, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", targetURL, bytes.NewReader(jsonBody))
	if err != nil {
		return nil, err
	}
	s.attachHeaders(req)

	return s.streamClient.Do(req)
}

func (s *aiService) ProxySearch(query string, projectID string) (*http.Response, error) {
	body := map[string]interface{}{
		"query":      query,
		"project_id": projectID,
	}

	targetURL := fmt.Sprintf("%s/api/ai/rag/search", s.baseURL)
	jsonBody, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest("POST", targetURL, bytes.NewReader(jsonBody))
	if err != nil {
		return nil, err
	}
	s.attachHeaders(req)

	return s.client.Do(req)
}

func (s *aiService) ProxyEmbed(text string, apiKey string, endpoint string) ([]float64, error) {
	body := map[string]interface{}{"text": text}
	if apiKey != "" {
		body["api_key"] = apiKey
	}
	if endpoint != "" {
		body["endpoint"] = endpoint
	}
	jsonBody, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	targetURL := fmt.Sprintf("%s/api/ai/embedding/generate", s.baseURL)
	req, err := http.NewRequest("POST", targetURL, bytes.NewReader(jsonBody))
	if err != nil {
		return nil, err
	}
	s.attachHeaders(req)

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("embedding service returned status %d", resp.StatusCode)
	}

	var result struct {
		Embedding []float64 `json:"embedding"`
	}
	if err := json.Unmarshal(data, &result); err != nil {
		return nil, err
	}
	return result.Embedding, nil
}

func (s *aiService) GetContextBudget(projectID string) (map[string]interface{}, error) {
	targetURL := fmt.Sprintf("%s/api/ai/context-budget?project_id=%s", s.baseURL, url.QueryEscape(projectID))
	req, err := http.NewRequest("GET", targetURL, nil)
	if err != nil {
		return nil, err
	}
	if s.internalToken != "" {
		req.Header.Set("X-Internal-Token", s.internalToken)
	}

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("ai service returned status %d", resp.StatusCode)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(data, &result); err != nil {
		return nil, err
	}
	return result, nil
}
