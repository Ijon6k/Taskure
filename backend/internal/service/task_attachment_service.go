package service

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/imageutil"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/storage"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"github.com/google/uuid"
	"gorm.io/datatypes"
)

// UploadAttachment stores a file in object storage, attaches it to the task and enqueues variant generation for images.
func (s *taskService) UploadAttachment(ctx context.Context, taskIDOrPublicID string, fileName string, reader io.Reader, fileSize int64, contentType string) (*models.Task, error) {
	task, err := s.taskRepo.FindTask(taskIDOrPublicID)
	if err != nil {
		return nil, err
	}

	ext := filepath.Ext(fileName)
	objectName := fmt.Sprintf("tasks/%s/%s_%s%s", task.ID, time.Now().Format("20060102_150405"), uuid.New().String()[:8], ext)

	var uploadResult *storage.UploadResult
	if s.storage != nil {
		res, err := s.storage.UploadFile(ctx, objectName, reader, fileSize, contentType)
		if err != nil {
			return nil, fmt.Errorf("failed to upload attachment to object storage: %w", err)
		}
		uploadResult = res
	} else {
		localPath := filepath.Join("storage", "kanban-uploads", objectName)
		if err := os.MkdirAll(filepath.Dir(localPath), 0755); err != nil {
			return nil, fmt.Errorf("create local storage dir: %w", err)
		}
		f, err := os.Create(localPath)
		if err != nil {
			return nil, fmt.Errorf("create local file: %w", err)
		}
		written, err := io.Copy(f, reader)
		_ = f.Close()
		if err != nil {
			return nil, fmt.Errorf("write local file: %w", err)
		}
		uploadResult = &storage.UploadResult{
			ObjectKey: objectName,
			PublicURL: fmt.Sprintf("/storage/kanban-uploads/%s", objectName),
			Size:      written,
		}
	}

	previewURL := ""
	if s.storage != nil && imageutil.IsPreviewableImage(contentType) && fileSize <= imageutil.MaxVariantSourceBytes {
		previewURL = fmt.Sprintf("%s?w=%d", s.storage.GetPublicURL(uploadResult.ObjectKey), storage.PreviewWidth)
		job := &models.ImageVariantJob{ObjectKey: uploadResult.ObjectKey}
		_ = s.variantJobs.Create(job)
	}

	attItem := AttachmentItem{
		ID:         "att_" + uuid.New().String()[:8],
		Type:       "file",
		Title:      fileName,
		URL:        uploadResult.PublicURL,
		PreviewURL: previewURL,
		Size:       util.FormatFileSize(fileSize),
		MimeType:   contentType,
		ObjectKey:  uploadResult.ObjectKey,
	}

	s.attachmentsMu.Lock()
	defer s.attachmentsMu.Unlock()

	freshTask, err := s.taskRepo.FindTask(task.ID)
	if err == nil && freshTask != nil {
		task = freshTask
	}

	var currentAtts []AttachmentItem
	if len(task.AttachmentsJSON) > 0 {
		_ = json.Unmarshal(task.AttachmentsJSON, &currentAtts)
	}
	currentAtts = append(currentAtts, attItem)

	attsBytes, err := json.Marshal(currentAtts)
	if err != nil {
		return nil, err
	}

	updates := map[string]interface{}{
		"attachments_json": datatypes.JSON(attsBytes),
	}

	if err := s.taskRepo.UpdateTask(task, updates); err != nil {
		return nil, err
	}

	return s.taskRepo.FindTask(task.ID)
}

// DeleteAttachment removes an attachment from the task and deletes its object from storage.
func (s *taskService) DeleteAttachment(ctx context.Context, taskIDOrPublicID string, attachmentID string) (*models.Task, error) {
	s.attachmentsMu.Lock()
	defer s.attachmentsMu.Unlock()

	task, err := s.taskRepo.FindTask(taskIDOrPublicID)
	if err != nil {
		return nil, err
	}

	var currentAtts []AttachmentItem
	if len(task.AttachmentsJSON) > 0 {
		_ = json.Unmarshal(task.AttachmentsJSON, &currentAtts)
	}

	var updatedAtts []AttachmentItem
	var targetObjectKey string

	for _, att := range currentAtts {
		if att.ID == attachmentID {
			targetObjectKey = att.ObjectKey
			if targetObjectKey == "" && strings.Contains(att.URL, "/storage/") {
				parts := strings.Split(att.URL, "/storage/kanban-uploads/")
				if len(parts) > 1 {
					targetObjectKey = parts[1]
				}
			}
		} else {
			updatedAtts = append(updatedAtts, att)
		}
	}

	if targetObjectKey != "" && s.storage != nil {
		if err := s.storage.DeleteFile(ctx, targetObjectKey); err != nil {
			return nil, fmt.Errorf("failed to delete attachment object: %w", err)
		}
		_ = s.variantJobs.DeleteByObjectKeys([]string{targetObjectKey})
		for _, key := range storage.RelatedKeys(targetObjectKey) {
			_ = s.storage.DeleteFile(ctx, key)
		}
	}

	attsBytes, err := json.Marshal(updatedAtts)
	if err != nil {
		return nil, err
	}

	updates := map[string]interface{}{
		"attachments_json": datatypes.JSON(attsBytes),
	}

	if err := s.taskRepo.UpdateTask(task, updates); err != nil {
		return nil, err
	}

	return s.taskRepo.FindTask(task.ID)
}

