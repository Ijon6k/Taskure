package service

import (
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/focusengine"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
)

func (s *taskService) GetFocusTask(projectID string, limit int, loc *time.Location) (*focusengine.FocusResult, error) {
	return s.GetFocusTaskForUser("", projectID, limit, loc)
}

func (s *taskService) GetFocusTaskForUser(userID string, projectID string, limit int, loc *time.Location) (*focusengine.FocusResult, error) {
	if limit <= 0 {
		limit = 100
	}
	var (
		pendingTasks []models.Task
		projects     []models.Project
		err          error
	)
	if userID != "" {
		pendingTasks, err = s.taskRepo.GetPendingTasksForUser(userID, projectID, limit)
		if err != nil {
			return nil, err
		}
		projects, err = s.projectRepo.GetFocusProjectsForUser(userID, projectID)
	} else {
		pendingTasks, err = s.taskRepo.GetPendingTasks(projectID, limit)
		if err != nil {
			return nil, err
		}
		projects, err = s.projectRepo.GetFocusProjects(projectID)
	}
	if err != nil {
		return nil, err
	}

	projectMap := make(map[string]models.Project, len(projects)*2)
	activeProjectIDs := make(map[string]bool, len(projects)*2)
	for _, p := range projects {
		projectMap[p.ID] = p
		if p.PublicID != "" {
			projectMap[p.PublicID] = p
		}
		if p.IsArchived || strings.EqualFold(p.Status, "archived") {
			continue
		}
		activeProjectIDs[p.ID] = true
		if p.PublicID != "" {
			activeProjectIDs[p.PublicID] = true
		}
	}

	hasActivePending := false
	for _, t := range pendingTasks {
		if activeProjectIDs[t.ProjectID] {
			hasActivePending = true
			break
		}
	}

	if !hasActivePending {
		columnIDs := make([]string, 0, len(projects)*3)
		for _, p := range projects {
			for _, col := range p.Columns {
				columnIDs = append(columnIDs, col.ID)
			}
		}
		counts, err := s.projectRepo.GetColumnTaskCounts(columnIDs)
		if err != nil {
			return nil, err
		}
		for i := range projects {
			for j := range projects[i].Columns {
				projects[i].Columns[j].TaskCount = counts[projects[i].Columns[j].ID]
			}
		}
	}

	result := focusengine.Evaluate(pendingTasks, projectMap, time.Now(), loc, focusengine.DefaultConfig())
	return &result, nil
}

// GetFocusOverview aggregates focus eligibility counts for the workspace.
func (s *taskService) GetFocusOverview() (*repository.FocusOverviewResult, error) {
	return s.projectRepo.GetFocusOverview()
}

// GetFocusOverviewForUser aggregates focus eligibility counts for a single user.
func (s *taskService) GetFocusOverviewForUser(userID string) (*repository.FocusOverviewResult, error) {
	if userID == "" {
		return s.projectRepo.GetFocusOverview()
	}
	return s.projectRepo.GetFocusOverviewForUser(userID)
}

