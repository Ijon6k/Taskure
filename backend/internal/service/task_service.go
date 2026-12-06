package service

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"sync"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/domain"
	"github.com/Ijon6k/Taskure/apps/api/internal/focusengine"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/storage"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type CreateTaskInput struct {
	Title       string     `json:"title" binding:"required"`
	ColumnID    string     `json:"column_id" binding:"required"`
	Priority    string     `json:"priority"`
	Description string     `json:"description"`
	DueDate     *time.Time `json:"due_date"`
	Tags        []string   `json:"tags"`
}

// Enum whitelists — invalid values fall back to defaults so the API never
// persists garbage, mirroring the import parser's tolerance.
var validTaskPriorities = map[string]bool{"none": true, "low": true, "medium": true, "high": true, "urgent": true}
var validTaskStatuses = map[string]bool{"todo": true, "in_progress": true, "done": true}

type MoveTaskInput struct {
	ColumnID string `json:"column_id" binding:"required"`
	Position int    `json:"position"`
	Status   string `json:"status"`
}

type AddChecklistInput struct {
	Title string `json:"title" binding:"required"`
}

type AttachmentItem struct {
	ID         string `json:"id"`
	Type       string `json:"type"`
	Title      string `json:"title"`
	URL        string `json:"url"`
	PreviewURL string `json:"preview_url,omitempty"`
	Size       string `json:"size"`
	MimeType   string `json:"mimeType"`
	ObjectKey  string `json:"object_key,omitempty"`
}

type TaskService interface {
	CreateTask(projectIDOrPublicID string, input CreateTaskInput) (*models.Task, error)
	GetTask(idOrPublicID string) (*models.Task, error)
	UpdateTask(idOrPublicID string, updates map[string]interface{}) (*models.Task, error)
	MoveTask(idOrPublicID string, input MoveTaskInput) (*models.Task, error)
	DeleteTask(idOrPublicID string) error
	GetSuggestedTags(projectIDOrPublicID string, limit int) ([]string, error)

	// Attachments (MinIO S3)
	UploadAttachment(ctx context.Context, taskIDOrPublicID string, fileName string, reader io.Reader, fileSize int64, contentType string) (*models.Task, error)
	DeleteAttachment(ctx context.Context, taskIDOrPublicID string, attachmentID string) (*models.Task, error)

	// Checklist
	AddChecklistItem(taskIDOrPublicID string, input AddChecklistInput) (*models.ChecklistItem, error)
	UpdateChecklistItem(id string, updates map[string]interface{}) (*models.ChecklistItem, error)
	DeleteChecklistItem(id string) error

	// Focus Engine
	GetFocusTask(projectID string, limit int, loc *time.Location) (*focusengine.FocusResult, error)
	GetFocusTaskForUser(userID string, projectID string, limit int, loc *time.Location) (*focusengine.FocusResult, error)
	GetFocusOverview() (*repository.FocusOverviewResult, error)
	GetFocusOverviewForUser(userID string) (*repository.FocusOverviewResult, error)
}

type taskService struct {
	db            *gorm.DB
	taskRepo      repository.TaskRepository
	projectRepo   repository.ProjectRepository
	columnRepo    repository.ColumnRepository
	variantJobs   repository.VariantJobRepository
	storage       storage.StorageService
	attachmentsMu sync.Mutex
}

// NewTaskService creates the task service.
func NewTaskService(db *gorm.DB, taskRepo repository.TaskRepository, projectRepo repository.ProjectRepository, columnRepo repository.ColumnRepository, variantJobs repository.VariantJobRepository, storage storage.StorageService) TaskService {
	return &taskService{
		db:          db,
		taskRepo:    taskRepo,
		projectRepo: projectRepo,
		columnRepo:  columnRepo,
		variantJobs: variantJobs,
		storage:     storage,
	}
}

// CreateTask creates a task in a column and records its tag usage.
func (s *taskService) CreateTask(projectIDOrPublicID string, input CreateTaskInput) (*models.Task, error) {
	project, err := s.projectRepo.FindProject(projectIDOrPublicID)
	if err != nil {
		return nil, err
	}

	// Reject columns that do not belong to this project (cross-project injection).
	col, err := s.columnRepo.FindColumnByID(input.ColumnID)
	if err != nil {
		return nil, fmt.Errorf("column not found: %w", err)
	}
	if col.ProjectID != project.ID {
		return nil, fmt.Errorf("column %s does not belong to project %s", input.ColumnID, project.ID)
	}

	priority := strings.ToLower(strings.TrimSpace(input.Priority))
	if !validTaskPriorities[priority] {
		priority = "none"
	}

	count, err := s.taskRepo.GetCountByColumnID(input.ColumnID)
	if err != nil {
		return nil, err
	}

	task := models.Task{
		Title:       input.Title,
		Description: input.Description,
		ColumnID:    input.ColumnID,
		ProjectID:   project.ID,
		Priority:    priority,
		Status:      "todo",
		Position:    int(count),
		DueDate:     input.DueDate,
	}

	if len(input.Tags) > 0 {
		tagsJSON, _ := json.Marshal(input.Tags)
		task.Tags = datatypes.JSON(tagsJSON)
	}

	err = s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&task).Error; err != nil {
			return err
		}

		if err := domain.EmitEvent(s.db, tx, "task", task.ID, "task.created", map[string]string{"title": task.Title, "project_id": project.ID}); err != nil {
			return err
		}

		if len(input.Tags) > 0 {
			now := time.Now()
			for _, tag := range input.Tags {
				cleanTag := strings.TrimSpace(tag)
				if cleanTag == "" {
					continue
				}
				stat := models.ProjectTagStat{
					ProjectID:  project.ID,
					TagName:    cleanTag,
					UsageCount: 1,
					LastUsedAt: now,
				}
				if err := tx.Clauses(clause.OnConflict{
					Columns: []clause.Column{{Name: "project_id"}, {Name: "tag_name"}},
					DoUpdates: clause.Assignments(map[string]interface{}{
						"usage_count":  gorm.Expr("project_tag_stats.usage_count + 1"),
						"last_used_at": now,
						"updated_at":   now,
					}),
				}).Create(&stat).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	return s.taskRepo.FindTask(task.PublicID)
}

// GetTask returns one task with checklist and labels.
func (s *taskService) GetTask(idOrPublicID string) (*models.Task, error) {
	return s.taskRepo.FindTask(idOrPublicID)
}

// UpdateTask applies a partial update map, re-deriving checklist counts and positions where needed.
func (s *taskService) UpdateTask(idOrPublicID string, updates map[string]interface{}) (*models.Task, error) {
	task, err := s.taskRepo.FindTask(idOrPublicID)
	if err != nil {
		return nil, err
	}

	// Enum whitelist: reject unknown priority/status values so garbage never
	// reaches the column. null keeps its old no-op semantics (GORM skips nils).
	if priorityRaw, ok := updates["priority"]; ok {
		if priorityRaw == nil {
			delete(updates, "priority")
		} else {
			priority := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", priorityRaw)))
			if !validTaskPriorities[priority] {
				priority = "none"
			}
			updates["priority"] = priority
		}
	}
	if statusRaw, ok := updates["status"]; ok {
		if statusRaw == nil {
			delete(updates, "status")
		} else {
			status := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", statusRaw)))
			if !validTaskStatuses[status] {
				status = "todo"
			}
			updates["status"] = status
		}
	}

	// Safely parse due_date string into time.Time struct or nil for GORM map updates
	if dueDateRaw, ok := updates["due_date"]; ok {
		if dueDateStr, isStr := dueDateRaw.(string); isStr && dueDateStr != "" {
			if parsedTime, err := time.Parse(time.RFC3339, dueDateStr); err == nil {
				updates["due_date"] = parsedTime
			} else if parsedDate, err := time.Parse("2006-01-02", dueDateStr); err == nil {
				updates["due_date"] = parsedDate
			}
		} else if dueDateRaw == nil || (isStr && dueDateStr == "") {
			updates["due_date"] = nil
		}
	}

	// Safely serialize tags slice into JSONB (handles []interface{} from Gin JSON map binding)
	var recordedTags []string
	if tagsRaw, ok := updates["tags"]; ok {
		var tagStrings []string
		if tagsInterface, isSlice := tagsRaw.([]interface{}); isSlice {
			for _, item := range tagsInterface {
				if str, isStr := item.(string); isStr && str != "" {
					tagStrings = append(tagStrings, str)
				}
			}
		} else if tagsStr, isSlice := tagsRaw.([]string); isSlice {
			tagStrings = tagsStr
		}

		if len(tagStrings) > 0 {
			if tagsJSON, err := json.Marshal(tagStrings); err == nil {
				updates["tags"] = datatypes.JSON(tagsJSON)
			}
			recordedTags = tagStrings
		} else {
			updates["tags"] = datatypes.JSON([]byte("[]"))
		}
	}

	// Safely serialize attachments slice into JSONB column
	if attsRaw, ok := updates["attachments"]; ok {
		if attsJSON, err := json.Marshal(attsRaw); err == nil {
			updates["attachments_json"] = datatypes.JSON(attsJSON)
		} else {
			updates["attachments_json"] = datatypes.JSON([]byte("[]"))
		}
		delete(updates, "attachments")
	}
	if err := s.taskRepo.UpdateTask(task, updates); err != nil {
		return nil, err
	}

	// Record tag usage only after the update persists, so a failed write never
	// pollutes the suggestion stats.
	if len(recordedTags) > 0 {
		_ = s.taskRepo.RecordTagUsage(task.ProjectID, recordedTags)
	}

	return s.taskRepo.FindTask(task.ID)
}

// GetSuggestedTags returns the most-used tags in a project.
func (s *taskService) GetSuggestedTags(projectIDOrPublicID string, limit int) ([]string, error) {
	project, err := s.projectRepo.FindProject(projectIDOrPublicID)
	if err != nil {
		return nil, err
	}
	stats, err := s.taskRepo.GetSuggestedTags(project.ID, limit)
	if err != nil {
		return nil, err
	}
	result := make([]string, 0, len(stats))
	for _, st := range stats {
		result = append(result, st.TagName)
	}
	return result, nil
}

// extractAttachmentKeys returns the object-storage keys referenced by a task's
// attachments_json payload, falling back to parsing the URL for legacy entries
// that predate the object_key field.
func extractAttachmentKeys(attsJSON datatypes.JSON) []string {
	if len(attsJSON) == 0 {
		return nil
	}
	var items []AttachmentItem
	if err := json.Unmarshal(attsJSON, &items); err != nil {
		return nil
	}
	keys := make([]string, 0, len(items))
	for _, att := range items {
		key := att.ObjectKey
		if key == "" && strings.Contains(att.URL, "/storage/") {
			if parts := strings.Split(att.URL, "/storage/kanban-uploads/"); len(parts) > 1 {
				key = parts[1]
			}
		}
		if key != "" {
			keys = append(keys, key)
		}
	}
	return keys
}

// MoveTask moves a task between columns and/or repositions it, applying column behavior status rules.
func (s *taskService) MoveTask(idOrPublicID string, input MoveTaskInput) (*models.Task, error) {
	task, err := s.taskRepo.FindTask(idOrPublicID)
	if err != nil {
		return nil, err
	}

	updates := map[string]interface{}{
		"column_id": input.ColumnID,
		"position":  input.Position,
	}

	// Look up target column's behavior directly and reject cross-project moves.
	col, err := s.columnRepo.FindColumnByID(input.ColumnID)
	if err != nil {
		return nil, err
	}
	if col.ProjectID != task.ProjectID {
		return nil, fmt.Errorf("column %s does not belong to task's project", input.ColumnID)
	}
	if col.Behavior == models.ColumnBehaviorCompleted {
		updates["status"] = "done"
	} else {
		if input.Status != "" {
			updates["status"] = input.Status
		} else {
			updates["status"] = "in_progress"
		}
	}

	if err := s.taskRepo.UpdateTask(task, updates); err != nil {
		return nil, err
	}

	return s.taskRepo.FindTask(task.ID)
}

// DeleteTask removes a task and deletes its attachment objects.
func (s *taskService) DeleteTask(idOrPublicID string) error {
	task, err := s.taskRepo.FindTask(idOrPublicID)
	if err != nil {
		return err
	}
	// Collect object keys first; the task row still holds them until deletion.
	keys := extractAttachmentKeys(task.AttachmentsJSON)
	err = s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("task_id = ?", task.ID).Delete(&models.ChecklistItem{}).Error; err != nil {
			return err
		}
		if err := tx.Where("task_id = ?", task.ID).Delete(&models.TaskNote{}).Error; err != nil {
			return err
		}
		if err := tx.Delete(task).Error; err != nil {
			return err
		}
		return domain.EmitEvent(s.db, tx, "task", task.ID, "task.deleted", map[string]string{"title": task.Title, "project_id": task.ProjectID})
	})
	if err != nil {
		return err
	}

	// Best-effort cleanup of orphaned objects and pending variant jobs after
	// the DB delete succeeds.
	_ = s.variantJobs.DeleteByObjectKeys(keys)
	cleanCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	deleteObjects(cleanCtx, s.storage, keys)
	return nil
}

// AddChecklistItem appends a subtask to a task.
func (s *taskService) AddChecklistItem(taskIDOrPublicID string, input AddChecklistInput) (*models.ChecklistItem, error) {
	task, err := s.taskRepo.FindTask(taskIDOrPublicID)
	if err != nil {
		return nil, err
	}

	count, err := s.taskRepo.GetChecklistCount(task.ID)
	if err != nil {
		return nil, err
	}

	item := models.ChecklistItem{
		Title:       input.Title,
		IsCompleted: false,
		Position:    int(count),
		TaskID:      task.ID,
	}

	if err := s.taskRepo.AddChecklistItem(&item); err != nil {
		return nil, err
	}

	return &item, nil
}

// UpdateChecklistItem applies partial updates to a subtask.
func (s *taskService) UpdateChecklistItem(id string, updates map[string]interface{}) (*models.ChecklistItem, error) {
	item, err := s.taskRepo.FindChecklistItem(id)
	if err != nil {
		return nil, err
	}

	if err := s.taskRepo.UpdateChecklistItem(item, updates); err != nil {
		return nil, err
	}
	return item, nil
}

// DeleteChecklistItem removes a subtask.
func (s *taskService) DeleteChecklistItem(id string) error {
	return s.taskRepo.DeleteChecklistItem(id)
}
