package service

import (
	"encoding/json"
	"fmt"

	"gorm.io/datatypes"
)

func (s *toolExecutionService) executeRagTool(toolName string, params map[string]interface{}, projectID string) (interface{}, error) {
	switch toolName {
	case "rag_search":
		query, _ := params["query"].(string)
		if query == "" {
			return nil, fmt.Errorf("rag.search requires query")
		}
		projectUUID, err := s.resolveProjectUUID(projectID)
		if err != nil {
			return nil, err
		}
		topK := 5
		if k, ok := numParam(params, "top_k"); ok && k > 0 {
			topK = int(k)
		}
		// Embedding is produced by the AI service (provider SDK); Go owns the
		// vector-store access. If embedding is unavailable (e.g., Anthropic/Gemini-only
		// key), fall back cleanly to Postgres full-text search (nil embedding).
		var embJSON datatypes.JSON
		threshold := 0.0
		if embedding, err := s.aiService.ProxyEmbed(query, "", ""); err == nil && len(embedding) > 0 {
			if raw, mErr := json.Marshal(embedding); mErr == nil {
				embJSON = datatypes.JSON(raw)
				threshold = 0.7
			}
		}
		chunks, err := s.contextRepo.HybridSearch(projectUUID, query, embJSON, topK, threshold)
		if err != nil {
			return nil, err
		}
		results := make([]map[string]interface{}, 0, len(chunks))
		for _, ch := range chunks {
			results = append(results, map[string]interface{}{
				"id":           ch.ID,
				"content":      ch.Content,
				"context_type": ch.ContextType,
				"chunk_index":  ch.ChunkIndex,
				"metadata":     ch.Metadata,
			})
		}
		return map[string]interface{}{"results": results, "total": len(results)}, nil
	case "rag_get_chunk":
		chunkID := strParam(params, "chunk_id")
		if chunkID == "" {
			return nil, fmt.Errorf("rag.get_chunk requires chunk_id")
		}
		projectUUID, err := s.resolveProjectUUID(projectID)
		if err != nil {
			return nil, err
		}
		chunk, err := s.contextRepo.FindByID(chunkID)
		if err != nil {
			return nil, err
		}
		if chunk.ProjectID != projectUUID {
			return nil, fmt.Errorf("chunk does not belong to project %s", projectID)
		}
		return map[string]interface{}{
			"id":           chunk.ID,
			"content":      chunk.Content,
			"context_type": chunk.ContextType,
			"chunk_index":  chunk.ChunkIndex,
			"metadata":     chunk.Metadata,
		}, nil
	default:
		return nil, fmt.Errorf("unknown rag tool: %s", toolName)
	}
}
