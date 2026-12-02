package handler

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type AIHandler struct {
	db              *gorm.DB
	aiService       service.AIService
	convService     service.ConversationService
	toolService     service.ToolExecutionService
	memoryService   service.MemoryService
	journalService  service.JournalService
	projectService  service.ProjectService
	taskService     service.TaskService
	providerService service.ProviderService
	contextRepo     repository.ContextRepository
	outboxRepo      repository.OutboxRepository
}

func NewAIHandler(
	db *gorm.DB,
	aiService service.AIService,
	convService service.ConversationService,
	toolService service.ToolExecutionService,
	memoryService service.MemoryService,
	journalService service.JournalService,
	projectService service.ProjectService,
	taskService service.TaskService,
	providerService service.ProviderService,
	contextRepo repository.ContextRepository,
	outboxRepo repository.OutboxRepository,
) *AIHandler {
	return &AIHandler{
		db:              db,
		aiService:       aiService,
		convService:     convService,
		toolService:     toolService,
		memoryService:   memoryService,
		journalService:  journalService,
		projectService:  projectService,
		taskService:     taskService,
		providerService: providerService,
		contextRepo:     contextRepo,
		outboxRepo:      outboxRepo,
	}
}

func (h *AIHandler) Chat(c *gin.Context) {
	var req struct {
		Messages   []service.ChatMessage `json:"messages" binding:"required"`
		Mode       string                `json:"mode"`
		ProjectID  string                `json:"project_id" binding:"required"`
		ProviderID string                `json:"provider_id"`
		Title      string                `json:"title"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	if req.Mode == "" {
		req.Mode = "thinking"
	}

	userID := middleware.GetUserID(c)
	if !userOwnsProject(h.db, userID, req.ProjectID) {
		response.NotFound(c, "Project not found")
		return
	}

	providerConfig := map[string]interface{}{}
	var fullProvider *service.DecryptedProvider
	if req.ProviderID != "" {
		if p, err := h.providerService.GetDecryptedForUser(req.ProviderID, userID, false); err == nil {
			fullProvider = p
		}
	} else {
		if p, err := h.providerService.GetDefaultForUser(userID, false); err == nil {
			fullProvider = p
		}
	}

	if fullProvider != nil {
		providerConfig["api_key"] = fullProvider.APIKey
		providerConfig["model"] = fullProvider.Model
		providerConfig["provider"] = service.NormalizeProviderName(fullProvider.Provider)
		if fullProvider.Endpoint != "" {
			providerConfig["endpoint"] = fullProvider.Endpoint
		}
		if len(fullProvider.Config) > 0 {
			var adv map[string]interface{}
			if err := json.Unmarshal(fullProvider.Config, &adv); err == nil {
				for k, v := range adv {
					providerConfig[k] = v
				}
			}
		}
	}

	resp, err := h.aiService.ProxyChat(req.Messages, req.Mode, req.ProjectID, providerConfig)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		response.Error(c, resp.StatusCode, string(body))
		return
	}

	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")
	c.Status(http.StatusOK)

	c.Stream(func(w io.Writer) bool {
		buf := make([]byte, 1024)
		n, err := resp.Body.Read(buf)
		if n > 0 {
			_, _ = w.Write(buf[:n])
			if f, ok := w.(http.Flusher); ok {
				f.Flush()
			}
		}
		return err == nil
	})
}

func (h *AIHandler) GetContextBudget(c *gin.Context) {
	projectID := c.Query("project_id")
	if projectID == "" {
		response.BadRequest(c, nil)
		return
	}
	if !userOwnsProject(h.db, middleware.GetUserID(c), projectID) {
		response.NotFound(c, "Project not found")
		return
	}

	result, err := h.aiService.GetContextBudget(projectID)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, result)
}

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
		if response.IsNotFound(err) {
			response.NotFound(c, "Context document not found")
			return
		}
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.Message(c, "Context deleted")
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

func (h *AIHandler) ListPendingApprovals(c *gin.Context) {
	response.OK(c, []interface{}{})
}

func (h *AIHandler) ApproveAction(c *gin.Context) {
	id := c.Param("id")
	response.OK(c, map[string]string{"status": "approved", "id": id})
}

func (h *AIHandler) RejectAction(c *gin.Context) {
	id := c.Param("id")
	response.OK(c, map[string]string{"status": "rejected", "id": id})
}

type assembleContextRequest struct {
	ProjectID string `json:"project_id" binding:"required"`
	Query     string `json:"query"`
}

func (h *AIHandler) AssembleContext(c *gin.Context) {
	var req assembleContextRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	if !userOwnsProject(h.db, middleware.GetUserID(c), req.ProjectID) {
		response.NotFound(c, "Project not found")
		return
	}

	project, err := h.projectService.GetProject(req.ProjectID)
	if err != nil {
		response.BadRequest(c, fmt.Errorf("project not found: %w", err))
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

	if req.Query != "" {
		ragResp, err := h.aiService.ProxySearch(req.Query, project.ID)
		if err == nil {
			defer ragResp.Body.Close()
			var ragResult interface{}
			_ = json.NewDecoder(ragResp.Body).Decode(&ragResult)
			result["rag_results"] = ragResult
		}
	}

	response.OK(c, result)
}

type indexChunk struct {
	Content   string         `json:"content"`
	Embedding datatypes.JSON `json:"embedding"`
	Metadata  datatypes.JSON `json:"metadata"`
}

type indexRequest struct {
	ProjectID string       `json:"project_id" binding:"required"`
	Chunks    []indexChunk `json:"chunks" binding:"required"`
}

func (h *AIHandler) Index(c *gin.Context) {
	var req indexRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	if !userOwnsProject(h.db, middleware.GetUserID(c), req.ProjectID) {
		response.NotFound(c, "Project not found")
		return
	}

	project, err := h.projectService.GetProject(req.ProjectID)
	if err != nil {
		response.BadRequest(c, fmt.Errorf("project not found: %w", err))
		return
	}

	chunks := make([]models.ProjectContext, len(req.Chunks))
	for i, ch := range req.Chunks {
		chunks[i] = models.ProjectContext{
			ProjectID:   project.ID,
			Content:     ch.Content,
			ContextType: "indexed",
			ChunkIndex:  i,
			TotalChunks: len(req.Chunks),
			Embedding:   ch.Embedding,
			Metadata:    ch.Metadata,
		}
	}

	if err := h.contextRepo.BatchCreate(chunks); err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.Created(c, map[string]interface{}{
		"indexed": len(chunks),
	})
}

// SearchRAG runs a hybrid vector+FTS search and returns numeric fusion scores.
func (h *AIHandler) SearchRAG(c *gin.Context) {
	var req struct {
		ProjectID string         `json:"project_id" binding:"required"`
		Query     string         `json:"query"`
		Embedding datatypes.JSON `json:"embedding" binding:"required"`
		TopK      int            `json:"top_k"`
		Threshold float64        `json:"similarity_threshold"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	if !userOwnsProject(h.db, middleware.GetUserID(c), req.ProjectID) {
		response.NotFound(c, "Project not found")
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
