package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/Ijon6k/Taskure/apps/api/internal/response"
	"github.com/Ijon6k/Taskure/apps/api/internal/service"
	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	service      service.AuthService
	cookieSecure bool
	expirySecs   int
}

func NewAuthHandler(service service.AuthService, cookieSecure bool, expiryHrs int) *AuthHandler {
	if expiryHrs <= 0 {
		expiryHrs = 72
	}
	return &AuthHandler{
		service:      service,
		cookieSecure: cookieSecure,
		expirySecs:   expiryHrs * 3600,
	}
}

func (h *AuthHandler) setSessionCookie(c *gin.Context, token string) {
	isHTTPS := h.cookieSecure || c.GetHeader("X-Forwarded-Proto") == "https" || c.Request.TLS != nil
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(middleware.AuthCookieName, token, h.expirySecs, "/", "", isHTTPS, true)
}

func (h *AuthHandler) clearSessionCookie(c *gin.Context) {
	isHTTPS := h.cookieSecure || c.GetHeader("X-Forwarded-Proto") == "https" || c.Request.TLS != nil
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(middleware.AuthCookieName, "", -1, "/", "", isHTTPS, true)
}

func (h *AuthHandler) GetStatus(c *gin.Context) {
	status, err := h.service.GetStatus()
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.OK(c, status)
}

func (h *AuthHandler) SetupAdmin(c *gin.Context) {
	var req struct {
		Name     string `json:"name" binding:"required"`
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	res, err := h.service.SetupAdmin(req.Name, req.Email, req.Password)
	if err != nil {
		if errors.Is(err, service.ErrAlreadyInitialized) {
			response.Error(c, http.StatusConflict, err.Error())
			return
		}
		response.Error(c, http.StatusBadRequest, err.Error())
		return
	}

	h.setSessionCookie(c, res.Token)
	response.Created(c, gin.H{"user": res.User})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req struct {
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	res, err := h.service.Login(req.Email, req.Password)
	if err != nil {
		if errors.Is(err, service.ErrUserDisabled) {
			response.Error(c, http.StatusForbidden, err.Error())
			return
		}
		response.Error(c, http.StatusUnauthorized, "Invalid email or password")
		return
	}

	h.setSessionCookie(c, res.Token)
	response.OK(c, gin.H{"user": res.User})
}

func (h *AuthHandler) Logout(c *gin.Context) {
	h.clearSessionCookie(c)
	response.Message(c, "Logged out")
}

func (h *AuthHandler) Register(c *gin.Context) {
	var req struct {
		Name        string `json:"name" binding:"required"`
		Email       string `json:"email" binding:"required"`
		Password    string `json:"password" binding:"required"`
		InviteToken string `json:"invite_token"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	res, err := h.service.Register(req.Name, req.Email, req.Password, req.InviteToken)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrInviteRequired), errors.Is(err, service.ErrInvalidInvite):
			response.Error(c, http.StatusForbidden, err.Error())
		case errors.Is(err, service.ErrEmailExists):
			response.Error(c, http.StatusConflict, err.Error())
		default:
			response.Error(c, http.StatusBadRequest, err.Error())
		}
		return
	}

	h.setSessionCookie(c, res.Token)
	response.Created(c, gin.H{"user": res.User})
}

func (h *AuthHandler) Me(c *gin.Context) {
	userID := middleware.GetUserID(c)
	user, err := h.service.GetCurrentUser(userID)
	if err != nil {
		response.NotFound(c, "User not found")
		return
	}
	response.OK(c, user)
}

func (h *AuthHandler) UpdateMe(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		Name            string `json:"name"`
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}

	user, newToken, err := h.service.UpdateProfile(userID, req.Name, req.CurrentPassword, req.NewPassword)
	if err != nil {
		response.Error(c, http.StatusBadRequest, err.Error())
		return
	}
	if newToken != "" {
		h.setSessionCookie(c, newToken)
	}
	response.OK(c, user)
}

// ── Admin Endpoints ──────────────────────────────────────────────────────────

func (h *AuthHandler) ListUsers(c *gin.Context) {
	users, err := h.service.ListUsers()
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.OK(c, users)
}

func (h *AuthHandler) CreateInvite(c *gin.Context) {
	var req struct {
		Role         string `json:"role"`
		ExpiresHours int    `json:"expires_hours"`
	}
	_ = c.ShouldBindJSON(&req)
	res, err := h.service.CreateInvite(middleware.GetUserID(c), req.Role, req.ExpiresHours)
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.Created(c, res)
}

func (h *AuthHandler) CreateUser(c *gin.Context) {
	var req struct {
		Name     string `json:"name" binding:"required"`
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
		Role     string `json:"role"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	user, err := h.service.CreateUserByAdmin(middleware.GetUserID(c), req.Name, req.Email, req.Password, req.Role)
	if err != nil {
		if errors.Is(err, service.ErrEmailExists) {
			response.Error(c, http.StatusConflict, err.Error())
			return
		}
		response.Error(c, http.StatusBadRequest, err.Error())
		return
	}
	response.Created(c, user)
}

func (h *AuthHandler) UpdateUser(c *gin.Context) {
	var req service.AdminUpdateUserInput
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	user, err := h.service.UpdateUserByAdmin(middleware.GetUserID(c), c.Param("id"), req)
	if err != nil {
		if response.IsNotFound(err) {
			response.NotFound(c, "User not found")
			return
		}
		if errors.Is(err, service.ErrCannotModifySelf) {
			response.Error(c, http.StatusBadRequest, err.Error())
			return
		}
		response.Error(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, user)
}

func (h *AuthHandler) ToggleSignup(c *gin.Context) {
	var req struct {
		AllowSignup bool `json:"allow_signup"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, err)
		return
	}
	allow, err := h.service.SetAllowSignup(middleware.GetUserID(c), req.AllowSignup)
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.OK(c, gin.H{"allow_signup": allow})
}

func (h *AuthHandler) ListAuditLogs(c *gin.Context) {
	limit := 50
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 {
			limit = n
		}
	}
	logs, err := h.service.ListAuditLogs(limit)
	if err != nil {
		response.SafeError(c, http.StatusInternalServerError, err)
		return
	}
	response.OK(c, logs)
}

