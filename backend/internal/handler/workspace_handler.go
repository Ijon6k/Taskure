package handler

import (
	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
)

type WorkspaceHandler struct {
	service service.WorkspaceService
}

// NewWorkspaceHandler wires the workspace HTTP handlers to the workspace service.
func NewWorkspaceHandler(service service.WorkspaceService) *WorkspaceHandler {
	return &WorkspaceHandler{service: service}
}

// GetDefaultWorkspace handles GET /workspaces/default — returns the authenticated user's personal workspace.
func (h *WorkspaceHandler) GetDefaultWorkspace(c *gin.Context) {
	ws, err := h.service.GetWorkspaceForUser(middleware.GetUserID(c))
	if err != nil {
		response.SafeError(c, 500, err)
		return
	}
	response.OK(c, ws)
}

// UpdateDefaultWorkspace handles PATCH /workspaces/default — updates the authenticated user's personal workspace.
func (h *WorkspaceHandler) UpdateDefaultWorkspace(c *gin.Context) {
	var input models.UpdateWorkspaceInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.BadRequest(c, err)
		return
	}

	updates := make(map[string]interface{})
	if input.Name != nil {
		updates["name"] = *input.Name
	}
	if input.Description != nil {
		updates["description"] = *input.Description
	}

	ws, err := h.service.UpdateWorkspaceForUser(middleware.GetUserID(c), updates)
	if err != nil {
		response.SafeError(c, 500, err)
		return
	}

	response.OK(c, ws)
}
