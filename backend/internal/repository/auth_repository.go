package repository

import (
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type AuthRepository interface {
	CountInitializedUsers() (int64, error)
	FindUserByID(id string) (*models.User, error)
	FindUserByEmail(email string) (*models.User, error)
	FindPlaceholderUser() (*models.User, error)
	CreateUser(tx *gorm.DB, user *models.User) error
	UpdateUser(tx *gorm.DB, userID string, updates map[string]interface{}) error
	ListUsers() ([]models.User, error)

	EnsureWorkspaceMember(tx *gorm.DB, workspaceID, userID, role string) error
	IsWorkspaceMember(workspaceID, userID string) (bool, error)
	ListWorkspaceMembers(workspaceID string) ([]models.WorkspaceMember, error)
	UpdateWorkspaceMemberRole(tx *gorm.DB, workspaceID, userID, role string) error

	CreateInvite(invite *models.InviteToken) error
	FindInviteByHash(hash string) (*models.InviteToken, error)
	MarkInviteUsed(tx *gorm.DB, inviteID, userID string, usedAt time.Time) error

	CreateAuditLog(entry *models.AuditLog) error
	ListAuditLogs(limit int) ([]models.AuditLog, error)
	DB() *gorm.DB
}

type authRepository struct {
	db *gorm.DB
}

func NewAuthRepository(db *gorm.DB) AuthRepository {
	return &authRepository{db: db}
}

func (r *authRepository) DB() *gorm.DB {
	return r.db
}

func (r *authRepository) dbOrTx(tx *gorm.DB) *gorm.DB {
	if tx != nil {
		return tx
	}
	return r.db
}

func (r *authRepository) CountInitializedUsers() (int64, error) {
	var count int64
	err := r.db.Model(&models.User{}).Where("password_hash <> ''").Count(&count).Error
	return count, err
}

func (r *authRepository) FindUserByID(id string) (*models.User, error) {
	var user models.User
	if err := r.db.Where("id = ?", id).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *authRepository) FindUserByEmail(email string) (*models.User, error) {
	var user models.User
	if err := r.db.Where("LOWER(email) = LOWER(?)", email).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *authRepository) FindPlaceholderUser() (*models.User, error) {
	var user models.User
	if err := r.db.Where("email = ? AND password_hash = ''", "developer@kanban.local").First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *authRepository) CreateUser(tx *gorm.DB, user *models.User) error {
	return r.dbOrTx(tx).Create(user).Error
}

func (r *authRepository) UpdateUser(tx *gorm.DB, userID string, updates map[string]interface{}) error {
	return r.dbOrTx(tx).Model(&models.User{}).Where("id = ?", userID).Updates(updates).Error
}

func (r *authRepository) ListUsers() ([]models.User, error) {
	var users []models.User
	err := r.db.Order("created_at asc").Find(&users).Error
	return users, err
}

func (r *authRepository) EnsureWorkspaceMember(tx *gorm.DB, workspaceID, userID, role string) error {
	member := models.WorkspaceMember{
		WorkspaceID: workspaceID,
		UserID:      userID,
		Role:        role,
	}
	return r.dbOrTx(tx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "workspace_id"}, {Name: "user_id"}},
		DoUpdates: clause.Assignments(map[string]interface{}{"role": role, "updated_at": time.Now()}),
	}).Create(&member).Error
}

func (r *authRepository) IsWorkspaceMember(workspaceID, userID string) (bool, error) {
	var count int64
	err := r.db.Model(&models.WorkspaceMember{}).
		Where("workspace_id = ? AND user_id = ?", workspaceID, userID).
		Count(&count).Error
	return count > 0, err
}

func (r *authRepository) ListWorkspaceMembers(workspaceID string) ([]models.WorkspaceMember, error) {
	var members []models.WorkspaceMember
	err := r.db.Where("workspace_id = ?", workspaceID).Find(&members).Error
	return members, err
}

func (r *authRepository) UpdateWorkspaceMemberRole(tx *gorm.DB, workspaceID, userID, role string) error {
	return r.dbOrTx(tx).Model(&models.WorkspaceMember{}).
		Where("workspace_id = ? AND user_id = ?", workspaceID, userID).
		Update("role", role).Error
}

func (r *authRepository) CreateInvite(invite *models.InviteToken) error {
	return r.db.Create(invite).Error
}

func (r *authRepository) FindInviteByHash(hash string) (*models.InviteToken, error) {
	var invite models.InviteToken
	if err := r.db.Where("token_hash = ?", hash).First(&invite).Error; err != nil {
		return nil, err
	}
	return &invite, nil
}

func (r *authRepository) MarkInviteUsed(tx *gorm.DB, inviteID, userID string, usedAt time.Time) error {
	return r.dbOrTx(tx).Model(&models.InviteToken{}).
		Where("id = ?", inviteID).
		Updates(map[string]interface{}{"used_at": usedAt, "used_by": userID}).Error
}

func (r *authRepository) CreateAuditLog(entry *models.AuditLog) error {
	return r.db.Create(entry).Error
}

func (r *authRepository) ListAuditLogs(limit int) ([]models.AuditLog, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	var logs []models.AuditLog
	err := r.db.Order("created_at desc").Limit(limit).Find(&logs).Error
	return logs, err
}

