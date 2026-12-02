package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
)

// ListProjectContexts returns persisted RAG/context documents for a project.
func (h *AIHandler) ListProjectContexts(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}
	chunks, err := h.contextRepo.ListByProject(project.ID, 100)
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	if chunks == nil {
		chunks = []models.ProjectContext{}
	}
	response.OK(c, chunks)
}

// CreateProjectContext stores a project documentation/spec note into pgvector
// project_contexts (generating an embedding when an OpenAI-compatible key is available,
// and always persisting text so Postgres FTS search still works).
func (h *AIHandler) CreateProjectContext(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	var req struct {
		Title       string                 `json:"title" binding:"required"`
		Content     string                 `json:"content" binding:"required"`
		ContextType string                 `json:"context_type"`
		Metadata    map[string]interface{} `json:"metadata"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	ctxType := strings.TrimSpace(req.ContextType)
	if ctxType == "" {
		ctxType = "document"
	}

	fullText := fmt.Sprintf("%s: %s", strings.TrimSpace(req.Title), strings.TrimSpace(req.Content))
	var embJSON datatypes.JSON
	var apiKey, endpoint string
	if p, err := h.providerService.GetDefaultForUser(middleware.GetUserID(c), false); err == nil {
		if service.NormalizeProviderName(p.Provider) == "openai" {
			apiKey = p.APIKey
			endpoint = p.Endpoint
		}
	}
	if vec, err := h.aiService.ProxyEmbed(fullText, apiKey, endpoint); err == nil && len(vec) > 0 {
		if b, mErr := json.Marshal(vec); mErr == nil {
			embJSON = datatypes.JSON(b)
		}
	}

	meta := req.Metadata
	if meta == nil {
		meta = map[string]interface{}{}
	}
	meta["title"] = strings.TrimSpace(req.Title)
	meta["doc_type"] = ctxType
	metaBytes, _ := json.Marshal(meta)

	chunk := models.ProjectContext{
		ProjectID:   project.ID,
		Content:     fullText,
		ContextType: ctxType,
		ChunkIndex:  0,
		TotalChunks: 1,
		Metadata:    datatypes.JSON(metaBytes),
		Embedding:   embJSON,
	}
	if err := h.contextRepo.BatchCreate([]models.ProjectContext{chunk}); err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}

	response.Created(c, chunk)
}

// DeleteProjectContext deletes a project context document by ID or public NanoID.
func (h *AIHandler) DeleteProjectContext(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}
	if err := h.contextRepo.DeleteByID(project.ID, c.Param("contextId")); err != nil {
		response.HandleServiceError(c, err, "Context document not found")
		return
	}
	response.Message(c, "Context deleted")
}

// GetProjectContextStatus returns aggregated RAG indexing status per source_id for a project.
func (h *AIHandler) GetProjectContextStatus(c *gin.Context) {
	project, err := h.projectService.GetProject(c.Param("id"))
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}
	statuses, err := h.contextRepo.GetStatusByProject(project.ID)
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	if statuses == nil {
		statuses = []repository.ContextSourceStatus{}
	}
	response.OK(c, statuses)
}
