package handler

import (
	"encoding/json"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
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

	userID := middleware.GetUserID(c)
	updates := make(map[string]interface{})
	if input.Name != nil {
		updates["name"] = *input.Name
	}
	if input.Description != nil {
		updates["description"] = *input.Description
	}
	if len(input.Settings) > 0 {
		existingWS, err := h.service.GetWorkspaceForUser(userID)
		if err != nil {
			response.SafeError(c, 500, err)
			return
		}
		merged := make(map[string]interface{})
		if len(existingWS.Settings) > 0 {
			_ = json.Unmarshal(existingWS.Settings, &merged)
		}
		for k, v := range input.Settings {
			merged[k] = v
		}
		if b, err := json.Marshal(merged); err == nil {
			updates["settings"] = datatypes.JSON(b)
		}
	}

	ws, err := h.service.UpdateWorkspaceForUser(userID, updates)
	if err != nil {
		response.SafeError(c, 500, err)
		return
	}

	response.OK(c, ws)
}
