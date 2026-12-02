package handler

import (
	"encoding/json"
	"fmt"
	"strconv"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
)

func (h *AIHandler) GetProjectMemory(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.OK(c, map[string]interface{}{})
		return
	}
	memory, err := h.memoryService.GetProjectMemory(project.ID)
	if err != nil {
		response.OK(c, map[string]interface{}{})
		return
	}
	response.OK(c, memory)
}

func (h *AIHandler) GetProjectJournal(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.OK(c, []interface{}{})
		return
	}
	limit := 10
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 {
			limit = n
		}
	}
	entries, err := h.journalService.GetRecentEntries(project.ID, limit)
	if err != nil {
		response.OK(c, []interface{}{})
		return
	}
	if entries == nil {
		entries = []models.JournalEntry{}
	}
	response.OK(c, entries)
}

func (h *AIHandler) GetProjectTasks(c *gin.Context) {
	project, err := h.projectService.GetProjectOverview(c.Param("id"))
	if err != nil {
		response.OK(c, []interface{}{})
		return
	}
	tasks := []models.Task{}
	for _, col := range project.Columns {
		tasks = append(tasks, col.Tasks...)
	}
	response.OK(c, tasks)
}

func (h *AIHandler) GetProjectColumns(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.OK(c, []interface{}{})
		return
	}
	cols := project.Columns
	if cols == nil {
		cols = []models.Column{}
	}
	response.OK(c, cols)
}

func (h *AIHandler) GetProjectDiscussions(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.OK(c, []interface{}{})
		return
	}
	var discussions []models.Discussion
	if err := h.db.Where("project_id = ?", project.ID).Order("created_at desc").Limit(20).Find(&discussions).Error; err != nil {
		response.OK(c, []interface{}{})
		return
	}
	if discussions == nil {
		discussions = []models.Discussion{}
	}
	response.OK(c, discussions)
}

func (h *AIHandler) GetAIContext(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.OK(c, map[string]interface{}{})
		return
	}
	result := map[string]interface{}{}

	if memory, err := h.memoryService.GetProjectMemory(project.ID); err == nil && memory != nil {
		result["memory"] = memory
	}
	if entries, err := h.journalService.GetRecentEntries(project.ID, 10); err == nil && len(entries) > 0 {
		result["journal"] = entries
	}
	result["project"] = project

	response.OK(c, result)
}

// GetInternalDefaultProvider returns the decrypted default OpenAI-compatible
// (or default) provider for background AI workers via InternalAuth only.
func (h *AIHandler) GetInternalDefaultProvider(c *gin.Context) {
	full, err := h.providerService.GetDefaultFull()
	if err != nil {
		response.NotFound(c, "No default provider configured")
		return
	}
	response.OK(c, gin.H{
		"id":       full.ID,
		"provider": service.NormalizeProviderName(full.Provider),
		"api_key":  full.APIKey,
		"endpoint": full.Endpoint,
		"model":    full.Model,
	})
}

// GetInternalProjectProvider returns the decrypted default provider belonging
// to the owner of the specified project (multi-tenant safe for background workers).
func (h *AIHandler) GetInternalProjectProvider(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("projectId"))
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}
	full, err := h.providerService.GetDefaultForUser(project.OwnerID, false)
	if err != nil {
		response.NotFound(c, "No provider configured for project owner")
		return
	}
	response.OK(c, gin.H{
		"id":       full.ID,
		"provider": service.NormalizeProviderName(full.Provider),
		"api_key":  full.APIKey,
		"endpoint": full.Endpoint,
		"model":    full.Model,
	})
}

type indexChunk struct {
	Content   string         `json:"content"`
	Embedding datatypes.JSON `json:"embedding"`
	Metadata  datatypes.JSON `json:"metadata"`
}

type indexRequest struct {
	ProjectID  string       `json:"project_id" binding:"required"`
	SourceType string       `json:"source_type"`
	SourceID   string       `json:"source_id"`
	Chunks     []indexChunk `json:"chunks" binding:"required"`
}

func (h *AIHandler) Index(c *gin.Context) {
	var req indexRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.projectService.GetProject(req.ProjectID)
	if err != nil {
		response.BadRequest(c, fmt.Errorf("project not found: %w", err))
		return
	}

	ctxType := req.SourceType
	if ctxType == "" {
		ctxType = "document"
	}

	chunks := make([]models.ProjectContext, len(req.Chunks))
	for i, ch := range req.Chunks {
		metaMap := map[string]interface{}{}
		if len(ch.Metadata) > 0 {
			_ = json.Unmarshal(ch.Metadata, &metaMap)
		}
		if req.SourceID != "" {
			metaMap["source_id"] = req.SourceID
		}
		metaBytes, _ := json.Marshal(metaMap)

		chunks[i] = models.ProjectContext{
			ProjectID:   project.ID,
			Content:     ch.Content,
			ContextType: ctxType,
			ChunkIndex:  i,
			TotalChunks: len(req.Chunks),
			Embedding:   ch.Embedding,
			Metadata:    datatypes.JSON(metaBytes),
		}
	}

	if req.SourceID != "" {
		if err := h.contextRepo.ReplaceBySource(project.ID, req.SourceID, chunks); err != nil {
			response.InternalServerError(c, err)
			return
		}
	} else if err := h.contextRepo.BatchCreate(chunks); err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.Created(c, map[string]interface{}{
		"indexed": len(chunks),
	})
}

// DeleteIndexBySource removes all RAG chunks for a specific source_id in a project.
func (h *AIHandler) DeleteIndexBySource(c *gin.Context) {
	var req struct {
		ProjectID string `json:"project_id" binding:"required"`
		SourceID  string `json:"source_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	project, err := h.projectService.GetProject(req.ProjectID)
	if err != nil {
		response.BadRequest(c, fmt.Errorf("project not found: %w", err))
		return
	}
	if err := h.contextRepo.DeleteBySource(project.ID, req.SourceID); err != nil {
		response.InternalServerError(c, err)
		return
	}
	response.Message(c, "deleted")
}

// SearchRAG runs a hybrid vector+FTS search and returns numeric fusion scores.
func (h *AIHandler) SearchRAG(c *gin.Context) {
	var req struct {
		ProjectID string         `json:"project_id" binding:"required"`
		Query     string         `json:"query"`
		Embedding datatypes.JSON `json:"embedding"`
		TopK      int            `json:"top_k"`
		Threshold float64        `json:"similarity_threshold"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.projectService.GetProject(req.ProjectID)
	if err != nil {
		response.BadRequest(c, fmt.Errorf("project not found: %w", err))
		return
	}

	chunks, err := h.contextRepo.HybridSearch(project.ID, req.Query, req.Embedding, req.TopK, req.Threshold)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	results := make([]map[string]interface{}, 0, len(chunks))
	for _, ch := range chunks {
		results = append(results, map[string]interface{}{
			"id":           ch.ID,
			"content":      ch.Content,
			"context_type": ch.ContextType,
			"chunk_index":  ch.ChunkIndex,
			"similarity":   ch.FusionScore,
		})
	}

	response.OK(c, map[string]interface{}{"results": results, "total": len(results)})
}

// PollOutbox returns unprocessed outbox events for the AI workers to consume.
func (h *AIHandler) PollOutbox(c *gin.Context) {
	limit := 50
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 {
			limit = n
		}
	}
	events, err := h.outboxRepo.ListUnprocessed(limit)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}
	if events == nil {
		events = []models.OutboxEvent{}
	}
	response.OK(c, events)
}

// AckOutbox marks an outbox event processed (or records a failure for retry).
func (h *AIHandler) AckOutbox(c *gin.Context) {
	var req struct {
		Success bool   `json:"success"`
		Error   string `json:"error"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	id := c.Param("id")
	if req.Success {
		if err := h.outboxRepo.MarkProcessed(id); err != nil {
			response.InternalServerError(c, err)
			return
		}
	} else {
		if err := h.outboxRepo.IncrementRetry(id, req.Error); err != nil {
			response.InternalServerError(c, err)
			return
		}
	}

	response.Message(c, "ok")
}
