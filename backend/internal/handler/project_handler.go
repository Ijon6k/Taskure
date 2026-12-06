package handler

import (
	"errors"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ProjectHandler struct {
	service service.ProjectService
}

// NewProjectHandler wires the project HTTP handlers to the project service.
func NewProjectHandler(service service.ProjectService) *ProjectHandler {
	return &ProjectHandler{service: service}
}

// ListProjects handles GET /projects — lists the user's projects (full payload).
func (h *ProjectHandler) ListProjects(c *gin.Context) {
	status := c.Query("status")
	search := c.Query("search")
	pinned := c.Query("pinned") == "true"

	projects, err := h.service.ListProjectsForUser(middleware.GetUserID(c), status, search, pinned)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, projects)
}

// ListProjectsSummary handles GET /projects/summary — lightweight list payload for sidebars/switchers.
func (h *ProjectHandler) ListProjectsSummary(c *gin.Context) {
	status := c.Query("status")
	search := c.Query("search")
	pinned := c.Query("pinned") == "true"

	projects, err := h.service.ListProjectsSummaryForUser(middleware.GetUserID(c), status, search, pinned)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, projects)
}

// CreateProject handles POST /projects — creates a project with default columns.
func (h *ProjectHandler) CreateProject(c *gin.Context) {
	var input service.CreateProjectInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.service.CreateProjectForUser(middleware.GetUserID(c), input)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.Created(c, project)
}

// GetProject handles GET /projects/:id — metadata + settings + column counts (no task rows).
func (h *ProjectHandler) GetProject(c *gin.Context) {
	idParam := c.Param("id")
	project, err := h.service.GetProject(idParam)
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	response.OK(c, project)
}

// GetProjectBoard handles GET /projects/:id/board — full board payload including tasks, checklists and labels.
func (h *ProjectHandler) GetProjectBoard(c *gin.Context) {
	idParam := c.Param("id")
	project, err := h.service.GetProjectBoard(idParam)
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	response.OK(c, project)
}

// ListProjectAssets handles GET /projects/:id/assets — flat overview resources + task attachments for the Asset Explorer.
func (h *ProjectHandler) ListProjectAssets(c *gin.Context) {
	idParam := c.Param("id")
	assets, err := h.service.ListProjectAssets(idParam)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			response.NotFound(c, "Project not found")
			return
		}
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, assets)
}

// GetProjectOverview handles GET /projects/:id/overview — columns with tasks reduced to light list fields.
func (h *ProjectHandler) GetProjectOverview(c *gin.Context) {
	idParam := c.Param("id")
	project, err := h.service.GetProjectOverview(idParam)
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	response.OK(c, project)
}

// UpdateProject handles PATCH /projects/:id — updates metadata and merges settings JSONB.
func (h *ProjectHandler) UpdateProject(c *gin.Context) {
	idParam := c.Param("id")
	var input service.UpdateProjectInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.service.UpdateProject(idParam, &input)
	if err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	response.OK(c, project)
}

// DeleteProject handles DELETE /projects/:id — deletes the project and its stored files.
func (h *ProjectHandler) DeleteProject(c *gin.Context) {
	idParam := c.Param("id")
	if err := h.service.DeleteProject(idParam); err != nil {
		response.NotFound(c, "Project not found")
		return
	}

	response.Message(c, "Project deleted successfully")
}

// DeleteProjectResource handles DELETE /projects/:id/resources/:resourceId — removes a resource and its object.
func (h *ProjectHandler) DeleteProjectResource(c *gin.Context) {
	idParam := c.Param("id")
	resourceIDParam := c.Param("resourceId")

	project, err := h.service.DeleteResource(c.Request.Context(), idParam, resourceIDParam)
	if err != nil {
		if response.IsNotFound(err) || errors.Is(err, service.ErrResourceNotFound) {
			response.NotFound(c, "Resource not found")
			return
		}
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, project)
}

// UploadProjectResource handles POST /projects/:id/resources/upload — stores a file in MinIO and links it as a resource.
func (h *ProjectHandler) UploadProjectResource(c *gin.Context) {
	idParam := c.Param("id")
	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.BadRequest(c, err)
		return
	}

	if err := util.ValidateUploadHeader(fileHeader); err != nil {
		response.BadRequest(c, err)
		return
	}

	file, err := fileHeader.Open()
	if err != nil {
		response.InternalServerError(c, err)
		return
	}
	defer file.Close()

	declared := fileHeader.Header.Get("Content-Type")
	reader, contentType, err := prepareUpload(file, declared)
	if err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.service.UploadResource(c.Request.Context(), idParam, fileHeader.Filename, reader, fileHeader.Size, contentType)
	if err != nil {
		response.InternalServerError(c, err)
		return
	}

	response.OK(c, project)
}

// UploadProjectBanner handles POST /projects/:id/banner — compresses an uploaded cover image to crisp WebP.
func (h *ProjectHandler) UploadProjectBanner(c *gin.Context) {
	idParam := c.Param("id")
	fileHeader, err := c.FormFile("file")
	if err != nil {
		response.BadRequest(c, err)
		return
	}
	if err := util.ValidateUploadHeader(fileHeader); err != nil {
		response.BadRequest(c, err)
		return
	}
	file, err := fileHeader.Open()
	if err != nil {
		response.InternalServerError(c, err)
		return
	}
	defer file.Close()

	declared := fileHeader.Header.Get("Content-Type")
	reader, contentType, err := prepareUpload(file, declared)
	if err != nil {
		response.BadRequest(c, err)
		return
	}

	project, err := h.service.UploadBanner(c.Request.Context(), idParam, fileHeader.Filename, reader, fileHeader.Size, contentType)
	if err != nil {
		response.BadRequest(c, err)
		return
	}
	response.OK(c, project)
}

// DeleteProjectBanner handles DELETE /projects/:id/banner — removes the project cover banner.
func (h *ProjectHandler) DeleteProjectBanner(c *gin.Context) {
	project, err := h.service.RemoveBanner(c.Request.Context(), c.Param("id"))
	if err != nil {
		response.InternalServerError(c, err)
		return
	}
	response.OK(c, project)
}
