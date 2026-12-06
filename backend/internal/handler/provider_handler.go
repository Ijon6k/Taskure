package handler

import (
	"errors"
	"net/http"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"github.com/gin-gonic/gin"
)

type ProviderHandler struct {
	service service.ProviderService
}

func NewProviderHandler(service service.ProviderService) *ProviderHandler {
	return &ProviderHandler{service: service}
}

func (h *ProviderHandler) ListProviders(c *gin.Context) {
	userID := middleware.GetUserID(c)
	isAdmin := middleware.GetUserRole(c) == "admin"
	configs, err := h.service.ListForUser(userID, isAdmin)
	if err != nil {
		response.SafeError(c, 500, err)
		return
	}
	response.OK(c, configs)
}

func (h *ProviderHandler) CreateProvider(c *gin.Context) {
	var req service.CreateProviderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	userID := middleware.GetUserID(c)
	if userID != "" {
		req.UserID = &userID
	}
	// Personal workspace keys are always private to the creating user.
	req.IsShared = false

	cfg, err := h.service.Create(req)
	if err != nil {
		if errors.Is(err, util.ErrInvalidEndpoint) || errors.Is(err, util.ErrBlockedEndpoint) {
			response.Error(c, http.StatusBadRequest, err.Error())
			return
		}
		response.SafeError(c, 500, err)
		return
	}

	response.Created(c, cfg)
}

func (h *ProviderHandler) UpdateProvider(c *gin.Context) {
	var req service.UpdateProviderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	userID := middleware.GetUserID(c)
	isAdmin := middleware.GetUserRole(c) == "admin"
	cfg, err := h.service.UpdateForUser(c.Param("id"), userID, isAdmin, req)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrProviderForbidden):
			response.Error(c, http.StatusForbidden, err.Error())
		case errors.Is(err, util.ErrInvalidEndpoint), errors.Is(err, util.ErrBlockedEndpoint):
			response.Error(c, http.StatusBadRequest, err.Error())
		case response.IsNotFound(err):
			response.NotFound(c, "Provider configuration not found")
		default:
			response.SafeError(c, 500, err)
		}
		return
	}

	response.OK(c, cfg)
}

func (h *ProviderHandler) DeleteProvider(c *gin.Context) {
	userID := middleware.GetUserID(c)
	isAdmin := middleware.GetUserRole(c) == "admin"
	if err := h.service.DeleteForUser(c.Param("id"), userID, isAdmin); err != nil {
		if errors.Is(err, service.ErrProviderForbidden) {
			response.Error(c, http.StatusForbidden, err.Error())
		} else if response.IsNotFound(err) {
			response.NotFound(c, "Provider configuration not found")
		} else {
			response.SafeError(c, 500, err)
		}
		return
	}

	response.Message(c, "Resource deleted")
}

func (h *ProviderHandler) TestProvider(c *gin.Context) {
	var req service.TestProviderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		id := c.Param("id")
		if id == "" {
			response.BadRequest(c, err)
			return
		}

		userID := middleware.GetUserID(c)
		isAdmin := middleware.GetUserRole(c) == "admin"
		full, lookupErr := h.service.GetDecryptedForUser(id, userID, isAdmin)
		if lookupErr != nil {
			if errors.Is(lookupErr, service.ErrProviderForbidden) {
				response.Error(c, http.StatusForbidden, lookupErr.Error())
			} else if response.IsNotFound(lookupErr) {
				response.NotFound(c, "Provider configuration not found")
			} else {
				response.InternalServerError(c, lookupErr)
			}
			return
		}

		req.Provider = full.Provider
		req.APIKey = full.APIKey
		req.Endpoint = full.Endpoint
		req.Model = full.Model
	}

	if err := h.service.Test(req); err != nil {
		response.Error(c, 400, err.Error())
		return
	}

	response.Message(c, "Provider test successful")
}
