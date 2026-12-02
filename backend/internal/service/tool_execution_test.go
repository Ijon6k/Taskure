package service

import (
	"errors"
	"testing"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"gorm.io/datatypes"
)

type stubProjectService struct {
	ProjectService
	project *models.Project
}

func (s *stubProjectService) GetProject(idOrPublicID string) (*models.Project, error) {
	return s.project, nil
}

type stubTaskService struct {
	TaskService
	task *models.Task
}

func (s *stubTaskService) GetTask(id string) (*models.Task, error) {
	return s.task, nil
}

type stubAIService struct {
	AIService
	embedErr error
}

func (s *stubAIService) ProxyEmbed(text string, apiKey string, endpoint string) ([]float64, error) {
	return nil, s.embedErr
}

type stubContextRepo struct {
	repository.ContextRepository
	lastQuery     string
	lastEmbedding datatypes.JSON
	lastThreshold float64
	chunks        []repository.ContextChunkResult
}

func (s *stubContextRepo) HybridSearch(projectID string, query string, embedding datatypes.JSON, limit int, similarityThreshold float64) ([]repository.ContextChunkResult, error) {
	s.lastQuery = query
	s.lastEmbedding = embedding
	s.lastThreshold = similarityThreshold
	return s.chunks, nil
}

func TestIsIndexableResource(t *testing.T) {
	cases := []struct {
		name string
		size int64
		want bool
	}{
		{"notes.md", 1024, true},
		{"spec.txt", 2048, true},
		{"arch.pdf", 1024 * 1024, true},
		{"plan.docx", 50000, true},
		{"config.json", 100 * 1024, true},
		{"huge.json", 600 * 1024, false},
		{"huge.pdf", 6 * 1024 * 1024, false},
		{"image.png", 1024, false},
		{"empty.md", 0, false},
	}
	for _, tc := range cases {
		if got := isIndexableResource(tc.name, tc.size); got != tc.want {
			t.Errorf("isIndexableResource(%q, %d) = %v, want %v", tc.name, tc.size, got, tc.want)
		}
	}
}

func TestRagSearchFallsBackToFTSWhenEmbedFails(t *testing.T) {
	ctxRepo := &stubContextRepo{
		chunks: []repository.ContextChunkResult{
			{
				ProjectContext: models.ProjectContext{
					PublicBase:  models.PublicBase{Base: models.Base{ID: "ctx-1"}},
					ProjectID:   "proj-uuid-1",
					Content:     "Auth uses JWT cookies",
					ContextType: "notebook",
					ChunkIndex:  0,
				},
			},
		},
	}
	svc := NewToolExecutionService(
		nil,
		&stubTaskService{},
		&stubProjectService{project: &models.Project{PublicBase: models.PublicBase{Base: models.Base{ID: "proj-uuid-1"}}}},
		nil,
		nil,
		nil,
		nil,
		&stubAIService{embedErr: errors.New("no openai key")},
		ctxRepo,
	)

	res, err := svc.Execute("rag_search", map[string]interface{}{"query": "JWT"}, "prj_abc")
	if err != nil {
		t.Fatalf("expected FTS fallback to succeed, got error: %v", err)
	}
	if ctxRepo.lastEmbedding != nil || ctxRepo.lastThreshold != 0 {
		t.Fatalf("expected nil embedding and 0 threshold on FTS fallback, got emb=%v thresh=%v", ctxRepo.lastEmbedding, ctxRepo.lastThreshold)
	}
	out := res.(map[string]interface{})
	if out["total"] != 1 {
		t.Fatalf("expected 1 result, got %v", out["total"])
	}
}

func TestTaskGetRejectsCrossProjectTask(t *testing.T) {
	svc := NewToolExecutionService(
		nil,
		&stubTaskService{task: &models.Task{PublicBase: models.PublicBase{Base: models.Base{ID: "task-1"}}, ProjectID: "other-proj"}},
		&stubProjectService{project: &models.Project{PublicBase: models.PublicBase{Base: models.Base{ID: "proj-uuid-1"}}}},
		nil,
		nil,
		nil,
		nil,
		nil,
		nil,
	)

	if _, err := svc.Execute("task_get", map[string]interface{}{"task_id": "task-1"}, "prj_abc"); err == nil {
		t.Fatal("expected error when accessing task from another project")
	}
}
