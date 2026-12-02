package handler

import (
	"github.com/Ijon6k/Taskure/apps/api/internal/config"
	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/Ijon6k/Taskure/apps/api/internal/storage"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type Container struct {
	AuthHandler         *AuthHandler
	WorkspaceHandler    *WorkspaceHandler
	ProjectHandler      *ProjectHandler
	ColumnHandler       *ColumnHandler
	TaskHandler         *TaskHandler
	ChecklistHandler    *ChecklistHandler
	FocusHandler        *FocusHandler
	ImportHandler       *ImportHandler
	SeedHandler         *SeedHandler
	StorageHandler      *StorageHandler
	NotebookHandler     *NotebookHandler
	ProviderHandler     *ProviderHandler
	AIHandler           *AIHandler
	ConversationHandler *ConversationHandler
	ToolHandler         *ToolHandler

	AuthMiddleware           gin.HandlerFunc
	AdminMiddleware          gin.HandlerFunc
	InternalAuthMiddleware   gin.HandlerFunc
	AuthOrInternalMiddleware gin.HandlerFunc
}

// NewContainer bundles all services and storage into the handler container used by route registration.
func NewContainer(
	db *gorm.DB,
	cfg config.Config,
	authService service.AuthService,
	workspaceService service.WorkspaceService,
	projectService service.ProjectService,
	columnService service.ColumnService,
	taskService service.TaskService,
	importService service.ImportService,
	seedService service.SeedService,
	storageSvc storage.StorageService,
	notebookService service.NotebookService,
	providerService service.ProviderService,
	aiService service.AIService,
	conversationService service.ConversationService,
	toolService service.ToolExecutionService,
	memoryService service.MemoryService,
	journalService service.JournalService,
	contextRepo repository.ContextRepository,
	outboxRepo repository.OutboxRepository,
) *Container {
	return &Container{
		AuthHandler:         NewAuthHandler(authService, cfg.CookieSecure, cfg.JWTExpiryHrs),
		WorkspaceHandler:    NewWorkspaceHandler(workspaceService),
		ProjectHandler:      NewProjectHandler(projectService),
		ColumnHandler:       NewColumnHandler(columnService),
		TaskHandler:         NewTaskHandler(taskService),
		ChecklistHandler:    NewChecklistHandler(taskService),
		FocusHandler:        NewFocusHandler(taskService),
		ImportHandler:       NewImportHandler(importService),
		SeedHandler:         NewSeedHandler(seedService),
		StorageHandler:      NewStorageHandler(storageSvc),
		NotebookHandler:     NewNotebookHandler(notebookService),
		ProviderHandler:     NewProviderHandler(providerService),
		AIHandler:           NewAIHandler(db, aiService, conversationService, toolService, memoryService, journalService, projectService, taskService, providerService, contextRepo, outboxRepo),
		ConversationHandler: NewConversationHandler(conversationService),
		ToolHandler:         NewToolHandler(toolService),

		AuthMiddleware:           middleware.Auth(cfg.JWTSecret, authService.ValidateUser),
		AdminMiddleware:          middleware.RequireAdmin(),
		InternalAuthMiddleware:   middleware.InternalAuth(cfg.InternalToken),
		AuthOrInternalMiddleware: middleware.AuthOrInternal(cfg.JWTSecret, cfg.InternalToken, authService.ValidateUser),
	}
}

// RegisterRoutes registers all /api endpoints onto the Gin RouterGroup.
func (c *Container) RegisterRoutes(r *gin.RouterGroup) {
	jsonBodyLimit := middleware.MaxBodySize(10 * 1024 * 1024)

	// ── Public Auth Routes (Rate-Limited) ────────────────────────────────────
	authPublic := r.Group("/auth")
	authPublic.Use(jsonBodyLimit, middleware.AuthRateLimiter())
	{
		authPublic.GET("/status", c.AuthHandler.GetStatus)
		authPublic.POST("/setup", c.AuthHandler.SetupAdmin)
		authPublic.POST("/login", c.AuthHandler.Login)
		authPublic.POST("/logout", c.AuthHandler.Logout)
		authPublic.POST("/register", c.AuthHandler.Register)
	}

	// ── Internal Service-to-Service Routes (Python AI <-> Go API) ────────────
	aiInternal := r.Group("/ai")
	aiInternal.Use(c.InternalAuthMiddleware)
	{
		aiInternal.POST("/tools/execute", c.ToolHandler.ExecuteTool)
		aiInternal.POST("/tools/execute-batch", c.ToolHandler.ExecuteBatch)
		aiInternal.POST("/index", c.AIHandler.Index)
		aiInternal.POST("/rag/search", c.AIHandler.SearchRAG)
		aiInternal.GET("/outbox/pending", c.AIHandler.PollOutbox)
		aiInternal.POST("/outbox/:id/ack", c.AIHandler.AckOutbox)
		aiInternal.GET("/providers/internal-default", c.AIHandler.GetInternalDefaultProvider)
	}

	// ── Shared User OR Internal AI Context Read Routes ───────────────────────
	ctxProjects := r.Group("/projects/:id")
	ctxProjects.Use(c.AuthOrInternalMiddleware)
	{
		ctxProjects.GET("/notebook", c.NotebookHandler.ListPages)
		ctxProjects.GET("/memory", c.AIHandler.GetProjectMemory)
		ctxProjects.GET("/journal", c.AIHandler.GetProjectJournal)
		ctxProjects.GET("/tasks", c.AIHandler.GetProjectTasks)
		ctxProjects.GET("/columns", c.AIHandler.GetProjectColumns)
		ctxProjects.GET("/discussions", c.AIHandler.GetProjectDiscussions)
		ctxProjects.GET("/ai-context", c.AIHandler.GetAIContext)
	}

	// ── Authenticated User Routes ────────────────────────────────────────────
	protected := r.Group("")
	protected.Use(c.AuthMiddleware)
	{
		protected.GET("/storage/*filepath", c.StorageHandler.ServeStorageFile)

		authMe := protected.Group("/auth")
		authMe.Use(jsonBodyLimit)
		{
			authMe.GET("/me", c.AuthHandler.Me)
			authMe.PATCH("/me", c.AuthHandler.UpdateMe)
		}

		// Admin-only routes (minimal team/member & audit management)
		admin := protected.Group("/admin")
		admin.Use(jsonBodyLimit, c.AdminMiddleware)
		{
			admin.GET("/users", c.AuthHandler.ListUsers)
			admin.POST("/users", c.AuthHandler.CreateUser)
			admin.PATCH("/users/:id", c.AuthHandler.UpdateUser)
			admin.POST("/invites", c.AuthHandler.CreateInvite)
			admin.PATCH("/settings/signup", c.AuthHandler.ToggleSignup)
			admin.GET("/audit-logs", c.AuthHandler.ListAuditLogs)
		}

		workspaces := protected.Group("/workspaces")
		workspaces.Use(jsonBodyLimit)
		{
			workspaces.GET("/default", c.WorkspaceHandler.GetDefaultWorkspace)
			workspaces.PATCH("/default", c.AdminMiddleware, c.WorkspaceHandler.UpdateDefaultWorkspace)
		}

		projects := protected.Group("/projects")
		projects.Use(jsonBodyLimit)
		{
			projects.GET("", c.ProjectHandler.ListProjects)
			projects.GET("/summary", c.ProjectHandler.ListProjectsSummary)
			projects.POST("", c.ProjectHandler.CreateProject)
			projects.GET("/:id", c.ProjectHandler.GetProject)
			projects.GET("/:id/board", c.ProjectHandler.GetProjectBoard)
			projects.GET("/:id/assets", c.ProjectHandler.ListProjectAssets)
			projects.GET("/:id/overview", c.ProjectHandler.GetProjectOverview)
			projects.PATCH("/:id", c.ProjectHandler.UpdateProject)
			projects.DELETE("/:id", c.ProjectHandler.DeleteProject)

			projects.POST("/:id/columns", c.ColumnHandler.CreateColumn)
			projects.POST("/:id/tasks", c.TaskHandler.CreateTask)
			projects.GET("/:id/suggested-tags", c.TaskHandler.GetSuggestedTags)

			projects.POST("/:id/notebook", c.NotebookHandler.CreatePage)

			// Project AI Context docs (pgvector + FTS)
			projects.GET("/:id/contexts", c.AIHandler.ListProjectContexts)
			projects.POST("/:id/contexts", c.AIHandler.CreateProjectContext)
			projects.DELETE("/:id/contexts/:contextId", c.AIHandler.DeleteProjectContext)

			projects.POST("/import", c.ImportHandler.ImportProject)
			projects.POST("/:id/import", c.ImportHandler.ReplaceBoard)
		}

		columns := protected.Group("/columns")
		columns.Use(jsonBodyLimit)
		{
			columns.PATCH("/:id", c.ColumnHandler.UpdateColumn)
			columns.DELETE("/:id", c.ColumnHandler.DeleteColumn)
		}

		tasks := protected.Group("/tasks")
		tasks.Use(jsonBodyLimit)
		{
			tasks.GET("/:id", c.TaskHandler.GetTask)
			tasks.PATCH("/:id/move", c.TaskHandler.MoveTask)
			tasks.PATCH("/:id", c.TaskHandler.UpdateTask)
			tasks.DELETE("/:id", c.TaskHandler.DeleteTask)
			tasks.POST("/:id/checklist", c.ChecklistHandler.AddChecklistItem)
		}

		projectUpload := protected.Group("/projects")
		projectUpload.Use(middleware.UploadRateLimiter())
		{
			projectUpload.POST("/:id/resources/upload", c.ProjectHandler.UploadProjectResource)
			projectUpload.DELETE("/:id/resources/:resourceId", c.ProjectHandler.DeleteProjectResource)
		}

		taskUpload := protected.Group("/tasks")
		taskUpload.Use(middleware.UploadRateLimiter())
		{
			taskUpload.POST("/:id/attachments", c.TaskHandler.UploadTaskAttachment)
			taskUpload.DELETE("/:id/attachments/:attachmentId", c.TaskHandler.DeleteTaskAttachment)
		}

		checklist := protected.Group("/checklist")
		checklist.Use(jsonBodyLimit)
		{
			checklist.PATCH("/:id", c.ChecklistHandler.UpdateChecklistItem)
			checklist.DELETE("/:id", c.ChecklistHandler.DeleteChecklistItem)
		}

		notebook := protected.Group("/notebook")
		notebook.Use(jsonBodyLimit)
		{
			notebook.GET("/:id", c.NotebookHandler.GetPage)
			notebook.PATCH("/:id", c.NotebookHandler.UpdatePage)
			notebook.DELETE("/:id", c.NotebookHandler.DeletePage)
		}

		protected.GET("/focus", c.FocusHandler.GetFocusTask)
		protected.GET("/focus/overview", c.FocusHandler.GetFocusOverview)

		seed := protected.Group("/seed")
		seed.Use(jsonBodyLimit, middleware.SeedRateLimiter(), c.AdminMiddleware)
		{
			seed.POST("", c.SeedHandler.SeedDemoData)
		}

		providers := protected.Group("/providers")
		providers.Use(jsonBodyLimit)
		{
			providers.GET("", c.ProviderHandler.ListProviders)
			providers.POST("", c.ProviderHandler.CreateProvider)
			providers.PUT("/:id", c.ProviderHandler.UpdateProvider)
			providers.DELETE("/:id", c.ProviderHandler.DeleteProvider)
			providers.POST("/:id/test", middleware.ProviderTestRateLimiter(), c.ProviderHandler.TestProvider)
		}

		aiGroup := protected.Group("/ai")
		aiGroup.Use(jsonBodyLimit)
		{
			aiGroup.POST("/chat", middleware.AIRateLimiter(), c.AIHandler.Chat)
			aiGroup.GET("/context-budget", c.AIHandler.GetContextBudget)
			aiGroup.GET("/approvals/pending", c.AIHandler.ListPendingApprovals)
			aiGroup.POST("/approvals/:id/approve", c.AIHandler.ApproveAction)
			aiGroup.POST("/approvals/:id/reject", c.AIHandler.RejectAction)
			aiGroup.POST("/context/assemble", c.AIHandler.AssembleContext)
		}

		projectConversations := protected.Group("/projects/:id/conversations")
		projectConversations.Use(jsonBodyLimit)
		{
			projectConversations.POST("", c.ConversationHandler.CreateConversation)
			projectConversations.GET("", c.ConversationHandler.ListConversations)
		}

		conversations := protected.Group("/conversations")
		conversations.Use(jsonBodyLimit)
		{
			conversations.GET("/:id", c.ConversationHandler.GetConversation)
			conversations.DELETE("/:id", c.ConversationHandler.DeleteConversation)
			conversations.GET("/:id/messages", c.ConversationHandler.ListMessages)
			conversations.POST("/:id/messages", c.ConversationHandler.AddMessage)
		}

		protected.GET("/messages/:id/context", c.ConversationHandler.GetMessageContext)
	}
}
