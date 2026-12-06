package repository

import (
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/pkg/nanoid"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type WorkspaceRepository interface {
	EnsureUserAndWorkspace() (*models.Workspace, error)
	EnsureWorkspaceForUser(userID string) (*models.Workspace, error)
	EnsureOnboardingProject(workspaceID, ownerID string) error
	GetDefaultWorkspace() (*models.Workspace, error)
	UpdateWorkspace(ws *models.Workspace, updates map[string]interface{}) error
	BackfillNanoIDs() error
}

type workspaceRepository struct {
	db *gorm.DB
}

// NewWorkspaceRepository creates the workspace repository.
func NewWorkspaceRepository(db *gorm.DB) WorkspaceRepository {
	return &workspaceRepository{db: db}
}

// EnsureUserAndWorkspace seeds the default user + personal workspace when the database is fresh.
func (r *workspaceRepository) EnsureUserAndWorkspace() (*models.Workspace, error) {
	var user models.User
	if err := r.db.First(&user).Error; err != nil {
		user = models.User{
			Name:  "Developer",
			Email: "developer@kanban.local",
		}
		if err := r.db.Create(&user).Error; err != nil {
			return nil, err
		}
	}

	var ws models.Workspace
	if err := r.db.Where("owner_id = ?", user.ID).First(&ws).Error; err != nil {
		ws = models.Workspace{
			Name:        "Personal Workspace",
			Slug:        "personal-workspace",
			Description: "Ruang kerja utama projek pribadi Anda",
			OwnerID:     user.ID,
		}
		if err := r.db.Create(&ws).Error; err != nil {
			return nil, err
		}
	}

	return &ws, nil
}

// EnsureWorkspaceForUser returns the user's personal workspace, creating one if needed.
func (r *workspaceRepository) EnsureWorkspaceForUser(userID string) (*models.Workspace, error) {
	var ws models.Workspace
	if err := r.db.Where("owner_id = ?", userID).First(&ws).Error; err == nil {
		return &ws, nil
	}

	ws = models.Workspace{
		Name:        "Personal Workspace",
		Slug:        "ws-" + uuid.NewString()[:8],
		Description: "Personal workspace",
		OwnerID:     userID,
	}
	if err := r.db.Create(&ws).Error; err != nil {
		// Handle concurrent creation race cleanly by re-querying.
		if err2 := r.db.Where("owner_id = ?", userID).First(&ws).Error; err2 == nil {
			return &ws, nil
		}
		return nil, err
	}
	_ = r.EnsureOnboardingProject(ws.ID, userID)
	return &ws, nil
}

// EnsureOnboardingProject creates a single starter project for a brand-new user workspace.
func (r *workspaceRepository) EnsureOnboardingProject(workspaceID, ownerID string) error {
	var count int64
	if err := r.db.Model(&models.Project{}).Where("workspace_id = ?", workspaceID).Count(&count).Error; err != nil || count > 0 {
		return err
	}

	return r.db.Transaction(func(tx *gorm.DB) error {
		project := models.Project{
			Name:         "Getting Started",
			Description:  "Starter board to explore Kanban, Notebook, and AI workflows.",
			Color:        "#5e6ad2",
			Status:       "active",
			IsPinned:     true,
			FocusEnabled: true,
			WorkspaceID:  workspaceID,
			OwnerID:      ownerID,
		}
		if err := tx.Create(&project).Error; err != nil {
			return err
		}

		todo := models.Column{Name: "Todo", Behavior: models.ColumnBehaviorActive, Position: 0, ProjectID: project.ID, Color: "#5e6ad2"}
		inProg := models.Column{Name: "In Progress", Behavior: models.ColumnBehaviorActive, Position: 1, ProjectID: project.ID, Color: "#F59E0B"}
		done := models.Column{Name: "Done", Behavior: models.ColumnBehaviorCompleted, Position: 2, ProjectID: project.ID, Color: "#27a644"}
		for _, col := range []*models.Column{&todo, &inProg, &done} {
			if err := tx.Create(col).Error; err != nil {
				return err
			}
		}

		tasks := []models.Task{
			{
				Title:       "Explore your Kanban board",
				Description: "Drag cards between columns or open a task to add checklists, tags, and due dates.",
				Priority:    "medium",
				Position:    0,
				ColumnID:    todo.ID,
				ProjectID:   project.ID,
			},
			{
				Title:       "Write a page in Notebook",
				Description: "Switch to the Notebook tab to create Markdown notes. Pages are indexed for AI search.",
				Priority:    "low",
				Position:    0,
				ColumnID:    inProg.ID,
				ProjectID:   project.ID,
			},
			{
				Title:       "Configure your AI provider",
				Description: "Add your OpenAI, Anthropic, or local LLM key in Settings → AI Providers.",
				Priority:    "low",
				Position:    1,
				ColumnID:    todo.ID,
				ProjectID:   project.ID,
			},
		}
		for i := range tasks {
			if err := tx.Create(&tasks[i]).Error; err != nil {
				return err
			}
		}

		onboardingPage := models.NotebookPage{
			Title:     "Welcome to Taskure",
			IsPinned:  true,
			Position:  0,
			ProjectID: project.ID,
			Content: `# Welcome to Taskure

Your personal workspace is ready. Here is a quick tour of what each tab does:

## 1. Board (Kanban)
- Drag tasks across **Todo**, **In Progress**, and **Done** (or create custom columns).
- Open any task card to add Markdown descriptions, checklists, priority, due dates, tags, and file attachments.
- Press **Import JSON** → **Template AI** to copy your board + prompt into any external AI chat and paste updated plans right back.

## 2. Notebook & AI Search (RAG)
- Write specs, meeting notes, and docs in Markdown using slash commands or paste Markdown directly.
- Saved pages are automatically chunked and indexed for **AI Search (RAG)** — look for the **Indexed** indicator in the header.

## 3. Resources
- Upload PDFs, Markdown, text, JSON specs, or images (you can also paste images with Ctrl+V).
- Text/document uploads (.pdf, .docx, .md, .txt, .json) are indexed for AI lookup while keeping Notebook clean.

## 4. AI Console
- Configure your own OpenAI, Anthropic, Google Gemini, or OpenAI-compatible local LLM key in **Settings → AI Providers**.
- Switch modes between **Fast**, **Thinking** (read-only project tools), **Plan** (structured board plans), and **Agent** (full actions).

## 5. Export & Self-Hosted Backup
- Export individual boards/projects as **JSON** or download complete **ZIP archives** (including Markdown notebooks and uploaded files) from **Settings → Workspace**.
`,
		}
		if err := tx.Create(&onboardingPage).Error; err != nil {
			return err
		}

		return nil
	})
}

// GetDefaultWorkspace loads the default workspace with its projects.
func (r *workspaceRepository) GetDefaultWorkspace() (*models.Workspace, error) {
	return r.EnsureUserAndWorkspace()
}

// UpdateWorkspace applies partial updates to a workspace.
func (r *workspaceRepository) UpdateWorkspace(ws *models.Workspace, updates map[string]interface{}) error {
	return r.db.Model(ws).Updates(updates).Error
}

// BackfillNanoIDs assigns public NanoIDs to legacy rows that predate them.
func (r *workspaceRepository) BackfillNanoIDs() error {
	var workspaces []models.Workspace
	if err := r.db.Where("public_id IS NULL OR public_id = ''").Find(&workspaces).Error; err == nil {
		for _, ws := range workspaces {
			if id, err := nanoid.Generate("ws"); err == nil {
				r.db.Model(&ws).Update("public_id", id)
			}
		}
	}

	var projects []models.Project
	if err := r.db.Where("public_id IS NULL OR public_id = ''").Find(&projects).Error; err == nil {
		for _, p := range projects {
			if id, err := nanoid.Generate("prj"); err == nil {
				r.db.Model(&p).Update("public_id", id)
			}
		}
	}

	var tasks []models.Task
	if err := r.db.Where("public_id IS NULL OR public_id = ''").Find(&tasks).Error; err == nil {
		for _, t := range tasks {
			if id, err := nanoid.Generate("tsk"); err == nil {
				r.db.Model(&t).Update("public_id", id)
			}
		}
	}

	return nil
}
