package service

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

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

