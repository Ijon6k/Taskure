package handler

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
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
