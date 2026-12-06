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
	DB *gorm.DB

	AuthHandler         *AuthHandler
	WorkspaceHandler    *WorkspaceHandler
	ProjectHandler      *ProjectHandler
	ColumnHandler       *ColumnHandler
	TaskHandler         *TaskHandler
	ChecklistHandler    *ChecklistHandler
	FocusHandler        *FocusHandler
	ImportHandler       *ImportHandler
	BackupHandler       *BackupHandler
	SystemHandler       *SystemHandler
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
	backupService service.BackupService,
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
		DB: db,

		AuthHandler:         NewAuthHandler(authService, cfg.CookieSecure, cfg.JWTExpiryHrs),
		WorkspaceHandler:    NewWorkspaceHandler(workspaceService),
		ProjectHandler:      NewProjectHandler(projectService),
		ColumnHandler:       NewColumnHandler(columnService),
		TaskHandler:         NewTaskHandler(taskService),
		ChecklistHandler:    NewChecklistHandler(taskService),
		FocusHandler:        NewFocusHandler(taskService),
		ImportHandler:       NewImportHandler(importService),
		BackupHandler:       NewBackupHandler(backupService),
		SystemHandler:       NewSystemHandler(),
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

	// ── System Metadata (Version & Update Check) ─────────────────────────────
	r.GET("/system/version", c.SystemHandler.GetVersion)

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
		aiInternal.POST("/index/delete", c.AIHandler.DeleteIndexBySource)
		aiInternal.POST("/rag/search", c.AIHandler.SearchRAG)
		aiInternal.GET("/outbox/pending", c.AIHandler.PollOutbox)
		aiInternal.POST("/outbox/:id/ack", c.AIHandler.AckOutbox)
		aiInternal.GET("/providers/internal-default", c.AIHandler.GetInternalDefaultProvider)
		aiInternal.GET("/providers/internal-project/:projectId", c.AIHandler.GetInternalProjectProvider)
		aiInternal.GET("/storage/*filepath", c.StorageHandler.ServeStorageFile)
	}

	// ── Shared User OR Internal AI Context Read Routes ───────────────────────
	ctxProjects := r.Group("/projects/:id")
	ctxProjects.Use(c.AuthOrInternalMiddleware, c.RequireProjectOwner("id"))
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
		protected.GET("/storage/*filepath", c.RequireStorageOwner(), c.StorageHandler.ServeStorageFile)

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
			workspaces.GET("/default/backup.zip", c.BackupHandler.DownloadWorkspaceBackupZIP)
			workspaces.PATCH("/default", c.WorkspaceHandler.UpdateDefaultWorkspace)
		}
		protected.POST("/workspaces/default/restore", middleware.UploadRateLimiter(), c.BackupHandler.RestoreWorkspaceZIP)
		protected.POST("/projects/restore", middleware.UploadRateLimiter(), c.BackupHandler.RestoreProjectZIP)

		projects := protected.Group("/projects")
		projects.Use(jsonBodyLimit)
		{
			projects.GET("", c.ProjectHandler.ListProjects)
			projects.GET("/summary", c.ProjectHandler.ListProjectsSummary)
			projects.POST("", c.ProjectHandler.CreateProject)
			projects.POST("/import", c.ImportHandler.ImportProject)

			projectItem := projects.Group("/:id")
			projectItem.Use(c.RequireProjectOwner("id"))
			{
				projectItem.GET("", c.ProjectHandler.GetProject)
				projectItem.GET("/board", c.ProjectHandler.GetProjectBoard)
				projectItem.GET("/assets", c.ProjectHandler.ListProjectAssets)
				projectItem.GET("/backup.zip", c.BackupHandler.DownloadProjectBackupZIP)
				projectItem.GET("/resources/archive.zip", c.BackupHandler.DownloadProjectResourcesZIP)
				projectItem.GET("/overview", c.ProjectHandler.GetProjectOverview)
				projectItem.PATCH("", c.ProjectHandler.UpdateProject)
				projectItem.DELETE("", c.ProjectHandler.DeleteProject)

				projectItem.POST("/columns", c.ColumnHandler.CreateColumn)
				projectItem.POST("/tasks", c.TaskHandler.CreateTask)
				projectItem.GET("/suggested-tags", c.TaskHandler.GetSuggestedTags)

				projectItem.POST("/notebook", c.NotebookHandler.CreatePage)

				// Project AI Context docs (pgvector + FTS)
				projectItem.GET("/contexts", c.AIHandler.ListProjectContexts)
				projectItem.GET("/contexts/status", c.AIHandler.GetProjectContextStatus)
				projectItem.POST("/contexts", c.AIHandler.CreateProjectContext)
				projectItem.DELETE("/contexts/:contextId", c.AIHandler.DeleteProjectContext)

				projectItem.POST("/import", c.ImportHandler.ReplaceBoard)
			}
		}

		columns := protected.Group("/columns/:id")
		columns.Use(jsonBodyLimit, c.RequireColumnOwner("id"))
		{
			columns.PATCH("", c.ColumnHandler.UpdateColumn)
			columns.DELETE("", c.ColumnHandler.DeleteColumn)
		}

		tasks := protected.Group("/tasks/:id")
		tasks.Use(jsonBodyLimit, c.RequireTaskOwner("id"))
		{
			tasks.GET("", c.TaskHandler.GetTask)
			tasks.PATCH("/move", c.TaskHandler.MoveTask)
			tasks.PATCH("", c.TaskHandler.UpdateTask)
			tasks.DELETE("", c.TaskHandler.DeleteTask)
			tasks.POST("/checklist", c.ChecklistHandler.AddChecklistItem)
		}

		projectUpload := protected.Group("/projects/:id")
		projectUpload.Use(middleware.UploadRateLimiter(), c.RequireProjectOwner("id"))
		{
			projectUpload.POST("/resources/upload", c.ProjectHandler.UploadProjectResource)
			projectUpload.DELETE("/resources/:resourceId", c.ProjectHandler.DeleteProjectResource)
			projectUpload.POST("/banner", c.ProjectHandler.UploadProjectBanner)
			projectUpload.DELETE("/banner", c.ProjectHandler.DeleteProjectBanner)
		}

		taskUpload := protected.Group("/tasks/:id")
		taskUpload.Use(middleware.UploadRateLimiter(), c.RequireTaskOwner("id"))
		{
			taskUpload.POST("/attachments", c.TaskHandler.UploadTaskAttachment)
			taskUpload.DELETE("/attachments/:attachmentId", c.TaskHandler.DeleteTaskAttachment)
		}

		checklist := protected.Group("/checklist/:id")
		checklist.Use(jsonBodyLimit, c.RequireChecklistOwner("id"))
		{
			checklist.PATCH("", c.ChecklistHandler.UpdateChecklistItem)
			checklist.DELETE("", c.ChecklistHandler.DeleteChecklistItem)
		}

		notebook := protected.Group("/notebook/:id")
		notebook.Use(jsonBodyLimit, c.RequireNotebookOwner("id"))
		{
			notebook.GET("", c.NotebookHandler.GetPage)
			notebook.PATCH("", c.NotebookHandler.UpdatePage)
			notebook.DELETE("", c.NotebookHandler.DeletePage)
		}

		protected.GET("/focus", c.FocusHandler.GetFocusTask)
		protected.GET("/focus/overview", c.FocusHandler.GetFocusOverview)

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
		projectConversations.Use(jsonBodyLimit, c.RequireProjectOwner("id"))
		{
			projectConversations.POST("", c.ConversationHandler.CreateConversation)
			projectConversations.GET("", c.ConversationHandler.ListConversations)
		}

		conversations := protected.Group("/conversations/:id")
		conversations.Use(jsonBodyLimit, c.RequireConversationOwner("id"))
		{
			conversations.GET("", c.ConversationHandler.GetConversation)
			conversations.DELETE("", c.ConversationHandler.DeleteConversation)
			conversations.GET("/messages", c.ConversationHandler.ListMessages)
			conversations.POST("/messages", c.ConversationHandler.AddMessage)
		}

		protected.GET("/messages/:id/context", c.RequireMessageOwner("id"), c.ConversationHandler.GetMessageContext)
	}
}
