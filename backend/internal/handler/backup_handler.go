package handler

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
)

const maxRestoreUploadBytes int64 = 150 * 1024 * 1024 // 150 MB

type BackupHandler struct {
	service service.BackupService
}

// NewBackupHandler wires the streaming ZIP backup and restore HTTP handlers.
func NewBackupHandler(service service.BackupService) *BackupHandler {
	return &BackupHandler{service: service}
}

// DownloadProjectBackupZIP streams a full project archive (JSON + Markdown notebook + resources).
func (h *BackupHandler) DownloadProjectBackupZIP(c *gin.Context) {
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", fmt.Sprintf("taskure-project-%s.zip", c.Param("id"))))
	if _, err := h.service.StreamProjectBackupZIP(c.Request.Context(), c.Param("id"), c.Writer); err != nil {
		if response.IsNotFound(err) {
			response.NotFound(c, "Project not found")
			return
		}
		response.SafeError(c, http.StatusInternalServerError, err)
	}
}

// DownloadProjectResourcesZIP streams only the project's uploaded resource & attachment files as a ZIP.
func (h *BackupHandler) DownloadProjectResourcesZIP(c *gin.Context) {
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", fmt.Sprintf("taskure-resources-%s.zip", c.Param("id"))))
	if _, err := h.service.StreamProjectResourcesZIP(c.Request.Context(), c.Param("id"), c.Writer); err != nil {
		if response.IsNotFound(err) {
			response.NotFound(c, "Project not found")
			return
		}
		response.SafeError(c, http.StatusInternalServerError, err)
	}
}

// DownloadWorkspaceBackupZIP streams a full account/workspace archive for the authenticated user.
func (h *BackupHandler) DownloadWorkspaceBackupZIP(c *gin.Context) {
	c.Header("Content-Type", "application/zip")
	c.Header("Content-Disposition", `attachment; filename="taskure-workspace-backup.zip"`)
	if _, err := h.service.StreamWorkspaceBackupZIP(c.Request.Context(), middleware.GetUserID(c), c.Writer); err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
	}
}

// RestoreProjectZIP restores a single project from an uploaded .zip archive.
func (h *BackupHandler) RestoreProjectZIP(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxRestoreUploadBytes)
	fh, err := c.FormFile("file")
	if err != nil {
		response.BadRequest(c, errors.New("missing backup zip file"))
		return
	}
	f, err := fh.Open()
	if err != nil {
		response.BadRequest(c, err)
		return
	}
	defer f.Close()

	res, err := h.service.RestoreProjectFromZIP(c.Request.Context(), middleware.GetUserID(c), f, fh.Size)
	if err != nil {
		if errors.Is(err, service.ErrInvalidBackupArchive) || errors.Is(err, service.ErrImportValidation) {
			response.BadRequest(c, err)
			return
		}
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.Created(c, res)
}

// RestoreWorkspaceZIP restores projects, notebooks, tags, and resources from a workspace .zip archive.
func (h *BackupHandler) RestoreWorkspaceZIP(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxRestoreUploadBytes)
	fh, err := c.FormFile("file")
	if err != nil {
		response.BadRequest(c, errors.New("missing backup zip file"))
		return
	}
	f, err := fh.Open()
	if err != nil {
		response.BadRequest(c, err)
		return
	}
	defer f.Close()

	res, err := h.service.RestoreWorkspaceFromZIP(c.Request.Context(), middleware.GetUserID(c), f, fh.Size)
	if err != nil {
		if errors.Is(err, service.ErrInvalidBackupArchive) || errors.Is(err, service.ErrImportValidation) {
			response.BadRequest(c, err)
			return
		}
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.Created(c, res)
}

