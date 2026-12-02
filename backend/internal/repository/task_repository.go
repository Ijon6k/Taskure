package repository

import (
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type TaskRepository interface {
	CreateTask(task *models.Task) error
	GetCountByColumnID(columnID string) (int64, error)
	FindTask(idOrPublicID string) (*models.Task, error)
	UpdateTask(task *models.Task, updates map[string]interface{}) error
	DeleteTask(task *models.Task) error
	GetPendingTasks(projectID string, limit int) ([]models.Task, error)
	GetPendingTasksForUser(userID string, projectID string, limit int) ([]models.Task, error)

	// Tag Stats
	RecordTagUsage(projectID string, tags []string) error
	GetSuggestedTags(projectID string, limit int) ([]models.ProjectTagStat, error)

	// Checklist
	AddChecklistItem(item *models.ChecklistItem) error
	GetChecklistCount(taskID string) (int64, error)
	FindChecklistItem(id string) (*models.ChecklistItem, error)
	UpdateChecklistItem(item *models.ChecklistItem, updates map[string]interface{}) error
	DeleteChecklistItem(id string) error

	// Asset Explorer
	GetTaskAttachmentRows(projectID string) ([]TaskAttachmentRow, error)
}

// TaskAttachmentRow is the minimal slice of a task the Asset Explorer needs:
// identity + attachment blob only — no joined columns, labels or checklists.
type TaskAttachmentRow struct {
	ID              string
	Title           string
	CreatedAt       time.Time
	AttachmentsJSON datatypes.JSON
}

type taskRepository struct {
	db *gorm.DB
}

// NewTaskRepository creates the task repository.
func NewTaskRepository(db *gorm.DB) TaskRepository {
	return &taskRepository{db: db}
}

// CreateTask persists a new task.
func (r *taskRepository) CreateTask(task *models.Task) error {
	return r.db.Create(task).Error
}

// GetCountByColumnID counts tasks in a column.
func (r *taskRepository) GetCountByColumnID(columnID string) (int64, error) {
	var count int64
	err := r.db.Model(&models.Task{}).Where("column_id = ?", columnID).Count(&count).Error
	return count, err
}

// FindTask loads a task with its checklist and labels, by id or public id.
func (r *taskRepository) FindTask(idOrPublicID string) (*models.Task, error) {
	var task models.Task
	query := r.db.Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB {
		return db.Order("position asc")
	}).Preload("Labels")

	if util.IsUUID(idOrPublicID) {
		query = query.Where("id = ? OR public_id = ?", idOrPublicID, idOrPublicID)
	} else {
		query = query.Where("public_id = ?", idOrPublicID)
	}

	err := query.First(&task).Error
	if err != nil {
		return nil, err
	}
	return &task, nil
}

// UpdateTask applies partial updates to a task.
func (r *taskRepository) UpdateTask(task *models.Task, updates map[string]interface{}) error {
	return r.db.Model(task).Updates(updates).Error
}

// DeleteTask removes a task and cascades soft-delete to checklist items and notes.
func (r *taskRepository) DeleteTask(task *models.Task) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("task_id = ?", task.ID).Delete(&models.ChecklistItem{}).Error; err != nil {
			return err
		}
		if err := tx.Where("task_id = ?", task.ID).Delete(&models.TaskNote{}).Error; err != nil {
			return err
		}
		return tx.Delete(task).Error
	})
}

// GetPendingTasksForUser returns the oldest non-done tasks belonging to a specific user's projects.
func (r *taskRepository) GetPendingTasksForUser(userID string, projectID string, limit int) ([]models.Task, error) {
	var tasks []models.Task
	query := r.db.Joins("JOIN projects ON projects.id = tasks.project_id").
		Where("projects.owner_id = ?", userID).
		Where("tasks.status IS DISTINCT FROM ?", "done")
	if projectID != "" {
		if util.IsUUID(projectID) {
			query = query.Where("tasks.project_id = ?", projectID)
		} else {
			var proj models.Project
			if err := r.db.Select("id").Where("public_id = ? AND owner_id = ?", projectID, userID).First(&proj).Error; err == nil {
				query = query.Where("tasks.project_id = ?", proj.ID)
			} else {
				query = query.Where("tasks.project_id = ?", projectID)
			}
		}
	}
	if limit <= 0 {
		limit = 100
	}
	err := query.
		Order("tasks.due_date ASC NULLS LAST").
		Order("CASE tasks.priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 WHEN 'low' THEN 1 ELSE 0 END DESC").
		Order("tasks.created_at ASC").
		Order("tasks.id ASC").
		Limit(limit).
		Preload("Column").
		Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		Preload("Labels").
		Find(&tasks).Error
	return tasks, err
}

// GetPendingTasks returns the oldest non-done tasks for a project (focus/upcoming feeds).
func (r *taskRepository) GetPendingTasks(projectID string, limit int) ([]models.Task, error) {
	var tasks []models.Task
	query := r.db.Where("status IS DISTINCT FROM ?", "done")
	if projectID != "" {
		if util.IsUUID(projectID) {
			query = query.Where("project_id = ?", projectID)
		} else {
			var proj models.Project
			if err := r.db.Select("id").Where("public_id = ?", projectID).First(&proj).Error; err == nil {
				query = query.Where("project_id = ?", proj.ID)
			} else {
				query = query.Where("project_id = ?", projectID)
			}
		}
	}
	if limit <= 0 {
		limit = 100
	}
	err := query.
		Order("due_date ASC NULLS LAST").
		Order("CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 WHEN 'low' THEN 1 ELSE 0 END DESC").
		Order("created_at ASC").
		Order("id ASC").
		Limit(limit).
		Preload("Column").
		Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		Preload("Labels").
		Find(&tasks).Error
	return tasks, err
}

// AddChecklistItem persists a new checklist item.
func (r *taskRepository) AddChecklistItem(item *models.ChecklistItem) error {
	return r.db.Create(item).Error
}

// GetChecklistCount counts checklist items for a task.
func (r *taskRepository) GetChecklistCount(taskID string) (int64, error) {
	var count int64
	err := r.db.Model(&models.ChecklistItem{}).Where("task_id = ?", taskID).Count(&count).Error
	return count, err
}

// FindChecklistItem loads one checklist item by id.
func (r *taskRepository) FindChecklistItem(id string) (*models.ChecklistItem, error) {
	var item models.ChecklistItem
	if err := r.db.First(&item, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

// UpdateChecklistItem applies partial updates to a checklist item.
func (r *taskRepository) UpdateChecklistItem(item *models.ChecklistItem, updates map[string]interface{}) error {
	return r.db.Model(item).Updates(updates).Error
}

// DeleteChecklistItem removes a checklist item.
func (r *taskRepository) DeleteChecklistItem(id string) error {
	return r.db.Delete(&models.ChecklistItem{}, "id = ?", id).Error
}

// GetTaskAttachmentRows loads the minimal task rows (id/title/attachments) the Asset Explorer needs.
func (r *taskRepository) GetTaskAttachmentRows(projectID string) ([]TaskAttachmentRow, error) {
	var rows []TaskAttachmentRow
	err := r.db.Model(&models.Task{}).
		Select("id, title, created_at, attachments_json").
		Where("project_id = ?", projectID).
		Scan(&rows).Error
	return rows, err
}

// RecordTagUsage bumps tag usage counters for a project.
func (r *taskRepository) RecordTagUsage(projectID string, tags []string) error {
	if projectID == "" || len(tags) == 0 {
		return nil
	}
	now := time.Now()
	for _, tag := range tags {
		cleanTag := strings.TrimSpace(tag)
		if cleanTag == "" {
			continue
		}
		stat := models.ProjectTagStat{
			ProjectID:  projectID,
			TagName:    cleanTag,
			UsageCount: 1,
			LastUsedAt: now,
		}
		err := r.db.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "project_id"}, {Name: "tag_name"}},
			DoUpdates: clause.Assignments(map[string]interface{}{
				"usage_count":  gorm.Expr("project_tag_stats.usage_count + 1"),
				"last_used_at": now,
				"updated_at":   now,
			}),
		}).Create(&stat).Error
		if err != nil {
			return err
		}
	}
	return nil
}

// GetSuggestedTags returns the most-used tags for a project.
func (r *taskRepository) GetSuggestedTags(projectID string, limit int) ([]models.ProjectTagStat, error) {
	if limit <= 0 {
		limit = 10
	}
	var stats []models.ProjectTagStat
	err := r.db.Where("project_id = ?", projectID).
		Order("usage_count DESC, last_used_at DESC").
		Limit(limit).
		Find(&stats).Error
	return stats, err
}
