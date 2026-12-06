package handler

import (
	"strings"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func userOwnsProject(db *gorm.DB, userID, idOrPublicID string) bool {
	if db == nil || userID == "" || idOrPublicID == "" {
		return false
	}
	var count int64
	q := db.Model(&models.Project{}).Where("owner_id = ?", userID)
	if util.IsUUID(idOrPublicID) {
		q = q.Where("id = ? OR public_id = ?", idOrPublicID, idOrPublicID)
	} else {
		q = q.Where("public_id = ?", idOrPublicID)
	}
	return q.Count(&count).Error == nil && count > 0
}

func userOwnsColumn(db *gorm.DB, userID, columnID string) bool {
	if db == nil || userID == "" || columnID == "" {
		return false
	}
	var count int64
	err := db.Model(&models.Column{}).
		Joins("JOIN projects ON projects.id = columns.project_id").
		Where("columns.id = ? AND projects.owner_id = ?", columnID, userID).
		Count(&count).Error
	return err == nil && count > 0
}

func userOwnsTask(db *gorm.DB, userID, taskIDOrPublicID string) bool {
	if db == nil || userID == "" || taskIDOrPublicID == "" {
		return false
	}
	var count int64
	q := db.Model(&models.Task{}).
		Joins("JOIN projects ON projects.id = tasks.project_id").
		Where("projects.owner_id = ?", userID)
	if util.IsUUID(taskIDOrPublicID) {
		q = q.Where("tasks.id = ? OR tasks.public_id = ?", taskIDOrPublicID, taskIDOrPublicID)
	} else {
		q = q.Where("tasks.public_id = ?", taskIDOrPublicID)
	}
	return q.Count(&count).Error == nil && count > 0
}

func userOwnsChecklistItem(db *gorm.DB, userID, itemID string) bool {
	if db == nil || userID == "" || itemID == "" {
		return false
	}
	var count int64
	err := db.Model(&models.ChecklistItem{}).
		Joins("JOIN tasks ON tasks.id = checklist_items.task_id").
		Joins("JOIN projects ON projects.id = tasks.project_id").
		Where("checklist_items.id = ? AND projects.owner_id = ?", itemID, userID).
		Count(&count).Error
	return err == nil && count > 0
}

func userOwnsNotebookPage(db *gorm.DB, userID, pageID string) bool {
	if db == nil || userID == "" || pageID == "" {
		return false
	}
	var count int64
	q := db.Model(&models.NotebookPage{}).
		Joins("JOIN projects ON projects.id = notebook_pages.project_id").
		Where("projects.owner_id = ?", userID)
	if util.IsUUID(pageID) {
		q = q.Where("notebook_pages.id = ? OR notebook_pages.public_id = ?", pageID, pageID)
	} else {
		q = q.Where("notebook_pages.public_id = ?", pageID)
	}
	return q.Count(&count).Error == nil && count > 0
}

func userOwnsConversation(db *gorm.DB, userID, convID string) bool {
	if db == nil || userID == "" || convID == "" {
		return false
	}
	var count int64
	err := db.Model(&models.Conversation{}).
		Joins("JOIN projects ON projects.id = conversations.project_id").
		Where("conversations.id = ? AND projects.owner_id = ?", convID, userID).
		Count(&count).Error
	return err == nil && count > 0
}

func userOwnsMessage(db *gorm.DB, userID, msgID string) bool {
	if db == nil || userID == "" || msgID == "" {
		return false
	}
	var count int64
	err := db.Model(&models.ConversationMessage{}).
		Joins("JOIN conversations ON conversations.id = conversation_messages.conversation_id").
		Joins("JOIN projects ON projects.id = conversations.project_id").
		Where("conversation_messages.id = ? AND projects.owner_id = ?", msgID, userID).
		Count(&count).Error
	return err == nil && count > 0
}

// RequireProjectOwner enforces that the authenticated user owns the target project.
// Requests authenticated via the internal service token (userID == "") are allowed.
func (c *Container) RequireProjectOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		userID := middleware.GetUserID(ctx)
		if userID == "" {
			ctx.Next()
			return
		}
		if !userOwnsProject(c.DB, userID, ctx.Param(param)) {
			response.NotFound(ctx, "Project not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireColumnOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsColumn(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Column not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireTaskOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsTask(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Task not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireChecklistOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsChecklistItem(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Checklist item not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireNotebookOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsNotebookPage(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Notebook page not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireConversationOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsConversation(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Conversation not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func (c *Container) RequireMessageOwner(param string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !userOwnsMessage(c.DB, middleware.GetUserID(ctx), ctx.Param(param)) {
			response.NotFound(ctx, "Message not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

func userOwnsBanner(db *gorm.DB, userID, relPath string) bool {
	if db == nil || userID == "" || relPath == "" {
		return false
	}
	var projects []models.Project
	if err := db.Model(&models.Project{}).Select("settings").Where("owner_id = ?", userID).Find(&projects).Error; err != nil {
		return false
	}
	for _, p := range projects {
		if strings.Contains(string(p.Settings), relPath) {
			return true
		}
	}
	return false
}

// RequireStorageOwner ensures uploaded project/task files are only served to their owner.
func (c *Container) RequireStorageOwner() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		userID := middleware.GetUserID(ctx)
		relPath := strings.TrimPrefix(ctx.Param("filepath"), "/")
		relPath = strings.TrimPrefix(relPath, "kanban-uploads/")
		relPath = strings.TrimPrefix(relPath, "kanban-assets/")
		if relPath == "" || strings.Contains(relPath, "..") {
			response.NotFound(ctx, "File not found")
			ctx.Abort()
			return
		}
		parts := strings.Split(relPath, "/")
		if len(parts) < 2 {
			response.NotFound(ctx, "File not found")
			ctx.Abort()
			return
		}
		switch parts[0] {
		case "projects":
			if !userOwnsProject(c.DB, userID, parts[1]) {
				response.NotFound(ctx, "File not found")
				ctx.Abort()
				return
			}
		case "tasks":
			if !userOwnsTask(c.DB, userID, parts[1]) {
				response.NotFound(ctx, "File not found")
				ctx.Abort()
				return
			}
		case "banners":
			if !userOwnsBanner(c.DB, userID, relPath) {
				response.NotFound(ctx, "File not found")
				ctx.Abort()
				return
			}
		default:
			response.NotFound(ctx, "File not found")
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

