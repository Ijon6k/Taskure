package service

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

var (
	ErrAlreadyInitialized = errors.New("instance is already initialized")
	ErrInvalidCredentials = errors.New("invalid email or password")
	ErrUserDisabled       = errors.New("user account is disabled")
	ErrInviteRequired     = errors.New("registration requires a valid invite link")
	ErrInvalidInvite      = errors.New("invite link is invalid or expired")
	ErrEmailExists        = errors.New("an account with this email already exists")
	ErrCannotModifySelf   = errors.New("cannot deactivate or demote your own admin account")
)

type AuthStatus struct {
	Initialized bool `json:"initialized"`
	AllowSignup bool `json:"allow_signup"`
}

type AuthResult struct {
	User  *models.User `json:"user"`
	Token string       `json:"-"`
}

type InviteResult struct {
	Token     string    `json:"token"`
	Role      string    `json:"role"`
	ExpiresAt time.Time `json:"expires_at"`
}

type AdminUpdateUserInput struct {
	IsActive       *bool   `json:"is_active"`
	Role           *string `json:"role"`
	NewPassword    *string `json:"new_password"`
	RevokeSessions bool    `json:"revoke_sessions"`
}

type AuthService interface {
	GetStatus() (*AuthStatus, error)
	BootstrapFromEnv(email, password string) error
	SetupAdmin(name, email, password string) (*AuthResult, error)
	Login(email, password string) (*AuthResult, error)
	Register(name, email, password, inviteToken string) (*AuthResult, error)
	ValidateUser(userID string) (role string, isActive bool, tokenVersion int, err error)
	GetCurrentUser(userID string) (*models.User, error)
	UpdateProfile(userID, name, currentPassword, newPassword string) (*models.User, string, error)

	// Admin operations
	ListUsers() ([]models.User, error)
	CreateInvite(adminID, role string, expiresHours int) (*InviteResult, error)
	CreateUserByAdmin(adminID, name, email, password, role string) (*models.User, error)
	UpdateUserByAdmin(adminID, targetUserID string, input AdminUpdateUserInput) (*models.User, error)
	SetAllowSignup(adminID string, allow bool) (bool, error)
	ListAuditLogs(limit int) ([]models.AuditLog, error)
}

type authService struct {
	repo          repository.AuthRepository
	workspaceRepo repository.WorkspaceRepository
	jwtSecret     string
	jwtExpiryHrs  int
}

func NewAuthService(
	repo repository.AuthRepository,
	workspaceRepo repository.WorkspaceRepository,
	jwtSecret string,
	jwtExpiryHrs int,
) AuthService {
	if jwtExpiryHrs <= 0 {
		jwtExpiryHrs = 72
	}
	return &authService{
		repo:          repo,
		workspaceRepo: workspaceRepo,
		jwtSecret:     jwtSecret,
		jwtExpiryHrs:  jwtExpiryHrs,
	}
}

func (s *authService) GetStatus() (*AuthStatus, error) {
	count, err := s.repo.CountInitializedUsers()
	if err != nil {
		return nil, err
	}
	allowSignup := false
	if ws, err := s.workspaceRepo.GetDefaultWorkspace(); err == nil && len(ws.Settings) > 0 {
		var settings map[string]interface{}
		if json.Unmarshal(ws.Settings, &settings) == nil {
			if v, ok := settings["allow_signup"].(bool); ok {
				allowSignup = v
			}
		}
	}
	return &AuthStatus{
		Initialized: count > 0,
		AllowSignup: allowSignup,
	}, nil
}

func (s *authService) BootstrapFromEnv(email, password string) error {
	email = strings.TrimSpace(email)
	if email == "" || password == "" {
		return nil
	}
	count, err := s.repo.CountInitializedUsers()
	if err != nil || count > 0 {
		return err
	}
	_, err = s.SetupAdmin("Admin", email, password)
	return err
}

func (s *authService) SetupAdmin(name, email, password string) (*AuthResult, error) {
	name = strings.TrimSpace(name)
	email = strings.ToLower(strings.TrimSpace(email))
	if name == "" {
		name = "Admin"
	}
	if email == "" || !strings.Contains(email, "@") {
		return nil, errors.New("valid email is required")
	}
	if len(password) < 8 {
		return nil, errors.New("password must be at least 8 characters")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return nil, err
	}

	ws, err := s.workspaceRepo.EnsureUserAndWorkspace()
	if err != nil {
		return nil, err
	}

	var admin *models.User
	err = s.repo.DB().Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Model(&models.User{}).Where("password_hash <> ''").Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			return ErrAlreadyInitialized
		}

		placeholder, phErr := s.repo.FindPlaceholderUser()
		if phErr == nil && placeholder != nil {
			updates := map[string]interface{}{
				"name":                 name,
				"email":                email,
				"password_hash":        string(hash),
				"role":                 "admin",
				"is_active":            true,
				"must_change_password": false,
				"token_version":        1,
			}
			if err := s.repo.UpdateUser(tx, placeholder.ID, updates); err != nil {
				return err
			}
			placeholder.Name = name
			placeholder.Email = email
			placeholder.PasswordHash = string(hash)
			placeholder.Role = "admin"
			placeholder.IsActive = true
			placeholder.TokenVersion = 1
			admin = placeholder
		} else {
			u := models.User{
				Name:         name,
				Email:        email,
				PasswordHash: string(hash),
				Role:         "admin",
				IsActive:     true,
				TokenVersion: 1,
			}
			if err := s.repo.CreateUser(tx, &u); err != nil {
				return err
			}
			admin = &u
		}

		if err := tx.Model(&models.Workspace{}).Where("id = ?", ws.ID).Update("owner_id", admin.ID).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Project{}).Where("workspace_id = ?", ws.ID).Update("owner_id", admin.ID).Error; err != nil {
			return err
		}
		return s.repo.EnsureWorkspaceMember(tx, ws.ID, admin.ID, "admin")
	})
	if err != nil {
		return nil, err
	}

	s.logAudit("user", admin.ID, "auth.setup_admin", "user", admin.ID, map[string]string{"email": admin.Email})
	token, err := s.signToken(admin)
	if err != nil {
		return nil, err
	}
	return &AuthResult{User: admin, Token: token}, nil
}

func (s *authService) Login(email, password string) (*AuthResult, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	if email == "" || password == "" {
		return nil, ErrInvalidCredentials
	}
	user, err := s.repo.FindUserByEmail(email)
	if err != nil || user.PasswordHash == "" {
		return nil, ErrInvalidCredentials
	}
	if !user.IsActive {
		return nil, ErrUserDisabled
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, ErrInvalidCredentials
	}

	if ws, err := s.workspaceRepo.EnsureWorkspaceForUser(user.ID); err == nil {
		_ = s.repo.EnsureWorkspaceMember(nil, ws.ID, user.ID, "owner")
	}

	if pws, pErr := s.workspaceRepo.EnsureWorkspaceForUser(user.ID); pErr == nil {
		_ = s.repo.EnsureWorkspaceMember(nil, pws.ID, user.ID, "owner")
	}

	token, err := s.signToken(user)
	if err != nil {
		return nil, err
	}
	s.logAudit("user", user.ID, "auth.login", "user", user.ID, map[string]string{"email": user.Email})
	return &AuthResult{User: user, Token: token}, nil
}

func (s *authService) Register(name, email, password, inviteToken string) (*AuthResult, error) {
	name = strings.TrimSpace(name)
	email = strings.ToLower(strings.TrimSpace(email))
	if name == "" || email == "" || !strings.Contains(email, "@") {
		return nil, errors.New("valid name and email are required")
	}
	if len(password) < 8 {
		return nil, errors.New("password must be at least 8 characters")
	}

	ws, err := s.workspaceRepo.GetDefaultWorkspace()
	if err != nil {
		return nil, err
	}

	role := "member"
	var invite *models.InviteToken

	if strings.TrimSpace(inviteToken) != "" {
		hash := hashToken(inviteToken)
		inv, err := s.repo.FindInviteByHash(hash)
		if err != nil || inv.UsedAt != nil || time.Now().After(inv.ExpiresAt) {
			return nil, ErrInvalidInvite
		}
		invite = inv
		if inv.Role == "admin" || inv.Role == "member" {
			role = inv.Role
		}
	} else {
		status, err := s.GetStatus()
		if err != nil {
			return nil, err
		}
		if !status.Initialized {
			return nil, errors.New("complete initial admin setup at /setup first")
		}
		if !status.AllowSignup {
			return nil, ErrInviteRequired
		}
	}

	if _, err := s.repo.FindUserByEmail(email); err == nil {
		return nil, ErrEmailExists
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return nil, err
	}

	user := &models.User{
		Name:         name,
		Email:        email,
		PasswordHash: string(hash),
		Role:         role,
		IsActive:     true,
		TokenVersion: 1,
	}

	err = s.repo.DB().Transaction(func(tx *gorm.DB) error {
		if err := s.repo.CreateUser(tx, user); err != nil {
			return err
		}
		if err := s.repo.EnsureWorkspaceMember(tx, ws.ID, user.ID, role); err != nil {
			return err
		}
		if invite != nil {
			if err := s.repo.MarkInviteUsed(tx, invite.ID, user.ID, time.Now()); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	if pws, pErr := s.workspaceRepo.EnsureWorkspaceForUser(user.ID); pErr == nil {
		_ = s.repo.EnsureWorkspaceMember(nil, pws.ID, user.ID, "owner")
	}

	token, err := s.signToken(user)
	if err != nil {
		return nil, err
	}
	s.logAudit("user", user.ID, "auth.register", "user", user.ID, map[string]string{"email": user.Email, "role": role})
	return &AuthResult{User: user, Token: token}, nil
}

func (s *authService) ValidateUser(userID string) (string, bool, int, error) {
	user, err := s.repo.FindUserByID(userID)
	if err != nil {
		return "", false, 0, err
	}
	return user.Role, user.IsActive, user.TokenVersion, nil
}

func (s *authService) GetCurrentUser(userID string) (*models.User, error) {
	return s.repo.FindUserByID(userID)
}

func (s *authService) UpdateProfile(userID, name, currentPassword, newPassword string) (*models.User, string, error) {
	user, err := s.repo.FindUserByID(userID)
	if err != nil {
		return nil, "", err
	}

	updates := map[string]interface{}{}
	if trimmed := strings.TrimSpace(name); trimmed != "" {
		updates["name"] = trimmed
	}

	reissueToken := false
	if newPassword != "" {
		if len(newPassword) < 8 {
			return nil, "", errors.New("new password must be at least 8 characters")
		}
		if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(currentPassword)); err != nil {
			return nil, "", errors.New("current password is incorrect")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), 12)
		if err != nil {
			return nil, "", err
		}
		updates["password_hash"] = string(hash)
		updates["must_change_password"] = false
		updates["token_version"] = user.TokenVersion + 1
		reissueToken = true
	}

	if len(updates) > 0 {
		if err := s.repo.UpdateUser(nil, user.ID, updates); err != nil {
			return nil, "", err
		}
	}

	updated, err := s.repo.FindUserByID(user.ID)
	if err != nil {
		return nil, "", err
	}
	var newToken string
	if reissueToken {
		newToken, _ = s.signToken(updated)
		s.logAudit("user", user.ID, "auth.password_changed", "user", user.ID, nil)
	}
	return updated, newToken, nil
}

func (s *authService) ListUsers() ([]models.User, error) {
	return s.repo.ListUsers()
}

func (s *authService) CreateInvite(adminID, role string, expiresHours int) (*InviteResult, error) {
	if role != "admin" {
		role = "member"
	}
	if expiresHours <= 0 || expiresHours > 720 {
		expiresHours = 168 // 7 days
	}

	ws, err := s.workspaceRepo.GetDefaultWorkspace()
	if err != nil {
		return nil, err
	}

	rawBytes := make([]byte, 24)
	if _, err := rand.Read(rawBytes); err != nil {
		return nil, err
	}
	rawToken := hex.EncodeToString(rawBytes)
	expiresAt := time.Now().Add(time.Duration(expiresHours) * time.Hour)

	inv := &models.InviteToken{
		TokenHash:   hashToken(rawToken),
		WorkspaceID: ws.ID,
		CreatedBy:   adminID,
		Role:        role,
		ExpiresAt:   expiresAt,
	}
	if err := s.repo.CreateInvite(inv); err != nil {
		return nil, err
	}

	s.logAudit("admin", adminID, "admin.create_invite", "invite", inv.ID, map[string]string{"role": role})
	return &InviteResult{Token: rawToken, Role: role, ExpiresAt: expiresAt}, nil
}

func (s *authService) CreateUserByAdmin(adminID, name, email, password, role string) (*models.User, error) {
	name = strings.TrimSpace(name)
	email = strings.ToLower(strings.TrimSpace(email))
	if name == "" || email == "" || !strings.Contains(email, "@") {
		return nil, errors.New("valid name and email are required")
	}
	if len(password) < 8 {
		return nil, errors.New("temporary password must be at least 8 characters")
	}
	if role != "admin" {
		role = "member"
	}
	if _, err := s.repo.FindUserByEmail(email); err == nil {
		return nil, ErrEmailExists
	}

	ws, err := s.workspaceRepo.GetDefaultWorkspace()
	if err != nil {
		return nil, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return nil, err
	}

	user := &models.User{
		Name:               name,
		Email:              email,
		PasswordHash:       string(hash),
		Role:               role,
		IsActive:           true,
		MustChangePassword: true,
		TokenVersion:       1,
	}

	err = s.repo.DB().Transaction(func(tx *gorm.DB) error {
		if err := s.repo.CreateUser(tx, user); err != nil {
			return err
		}
		return s.repo.EnsureWorkspaceMember(tx, ws.ID, user.ID, role)
	})
	if err != nil {
		return nil, err
	}

	if pws, pErr := s.workspaceRepo.EnsureWorkspaceForUser(user.ID); pErr == nil {
		_ = s.repo.EnsureWorkspaceMember(nil, pws.ID, user.ID, "owner")
	}

	s.logAudit("admin", adminID, "admin.create_user", "user", user.ID, map[string]string{"email": email, "role": role})
	return user, nil
}

func (s *authService) UpdateUserByAdmin(adminID, targetUserID string, input AdminUpdateUserInput) (*models.User, error) {
	target, err := s.repo.FindUserByID(targetUserID)
	if err != nil {
		return nil, err
	}

	if target.ID == adminID {
		if (input.IsActive != nil && !*input.IsActive) || (input.Role != nil && *input.Role != "admin") {
			return nil, ErrCannotModifySelf
		}
	}

	updates := map[string]interface{}{}
	bumpToken := input.RevokeSessions

	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
		if !*input.IsActive {
			bumpToken = true
		}
	}
	var newRole string
	if input.Role != nil {
		if *input.Role == "admin" {
			newRole = "admin"
		} else {
			newRole = "member"
		}
		updates["role"] = newRole
		bumpToken = true
	}
	if input.NewPassword != nil && *input.NewPassword != "" {
		if len(*input.NewPassword) < 8 {
			return nil, errors.New("password must be at least 8 characters")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(*input.NewPassword), 12)
		if err != nil {
			return nil, err
		}
		updates["password_hash"] = string(hash)
		updates["must_change_password"] = true
		bumpToken = true
	}
	if bumpToken {
		updates["token_version"] = target.TokenVersion + 1
	}

	if len(updates) > 0 {
		err = s.repo.DB().Transaction(func(tx *gorm.DB) error {
			if err := s.repo.UpdateUser(tx, target.ID, updates); err != nil {
				return err
			}
			if newRole != "" {
				if ws, err := s.workspaceRepo.GetDefaultWorkspace(); err == nil {
					_ = s.repo.UpdateWorkspaceMemberRole(tx, ws.ID, target.ID, newRole)
				}
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}

	s.logAudit("admin", adminID, "admin.update_user", "user", target.ID, updates)
	return s.repo.FindUserByID(target.ID)
}

func (s *authService) SetAllowSignup(adminID string, allow bool) (bool, error) {
	ws, err := s.workspaceRepo.GetDefaultWorkspace()
	if err != nil {
		return false, err
	}
	settingsMap := map[string]interface{}{}
	if len(ws.Settings) > 0 {
		_ = json.Unmarshal(ws.Settings, &settingsMap)
	}
	settingsMap["allow_signup"] = allow
	b, err := json.Marshal(settingsMap)
	if err != nil {
		return false, err
	}
	if err := s.workspaceRepo.UpdateWorkspace(ws, map[string]interface{}{"settings": datatypes.JSON(b)}); err != nil {
		return false, err
	}
	s.logAudit("admin", adminID, "admin.toggle_signup", "workspace", ws.ID, map[string]bool{"allow_signup": allow})
	return allow, nil
}

func (s *authService) ListAuditLogs(limit int) ([]models.AuditLog, error) {
	return s.repo.ListAuditLogs(limit)
}

func (s *authService) signToken(user *models.User) (string, error) {
	now := time.Now()
	claims := jwt.MapClaims{
		"sub":  user.ID,
		"role": user.Role,
		"tv":   user.TokenVersion,
		"iat":  now.Unix(),
		"exp":  now.Add(time.Duration(s.jwtExpiryHrs) * time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(s.jwtSecret))
}

func (s *authService) logAudit(actorType, actorID, action, targetType, targetID string, details interface{}) {
	var raw datatypes.JSON
	if details != nil {
		if b, err := json.Marshal(details); err == nil {
			raw = datatypes.JSON(b)
		}
	}
	if len(raw) == 0 {
		raw = datatypes.JSON([]byte("{}"))
	}
	_ = s.repo.CreateAuditLog(&models.AuditLog{
		ActorType:  actorType,
		ActorID:    actorID,
		Action:     action,
		TargetType: targetType,
		TargetID:   targetID,
		Details:    raw,
	})
}

func hashToken(raw string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(raw)))
	return hex.EncodeToString(sum[:])
}

func (s *authService) ValidateSecretConfigured() string {
	return fmt.Sprintf("expiry=%dh", s.jwtExpiryHrs)
}

