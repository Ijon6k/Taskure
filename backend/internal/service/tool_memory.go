package service

import (
	"encoding/json"
	"fmt"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
)

func (s *toolExecutionService) executeMemoryTool(toolName string, params map[string]interface{}, projectID string) (interface{}, error) {
	projectUUID, err := s.resolveProjectUUID(projectID)
	if err != nil {
		return nil, err
	}
	switch toolName {
	case "memory_get":
		return s.memoryService.GetProjectMemory(projectUUID)
	case "memory_update":
		updates := params
		if raw, ok := params["updates"]; ok {
			if m, ok := raw.(map[string]interface{}); ok {
				updates = m
			}
		}
		if len(updates) == 0 {
			return nil, fmt.Errorf("memory.update requires fields to update")
		}

		// Preserve existing fields when omitted in partial updates.
		existing, _ := s.memoryService.GetProjectMemory(projectUUID)
		summary := ""
		var goals, decisions, blockers, pinned json.RawMessage
		if existing != nil {
			summary = existing.Summary
			goals = json.RawMessage(existing.Goals)
			decisions = json.RawMessage(existing.Decisions)
			blockers = json.RawMessage(existing.Blockers)
			pinned = json.RawMessage(existing.PinnedFields)
		}

		if v, ok := updates["summary"].(string); ok {
			summary = v
		}
		if _, ok := updates["goals"]; ok {
			goals = jsonRawMessage(updates, "goals")
		}
		if _, ok := updates["decisions"]; ok {
			decisions = jsonRawMessage(updates, "decisions")
		}
		if _, ok := updates["blockers"]; ok {
			blockers = jsonRawMessage(updates, "blockers")
		}
		if _, ok := updates["pinned_fields"]; ok {
			pinned = jsonRawMessage(updates, "pinned_fields")
		}
		return s.memoryService.UpsertMemory(projectUUID, summary, goals, decisions, blockers, pinned)
	case "memory_history":
		limit := 10
		if l, ok := numParam(params, "limit"); ok && l > 0 {
			limit = int(l)
		}
		return s.memoryService.GetHistory(projectUUID, limit)
	case "memory_save_history":
		snapshot := jsonRawMessage(params, "snapshot")
		trigger, _ := params["trigger_event"].(string)
		return s.memoryService.SaveHistory(projectUUID, snapshot, trigger)
	case "memory_count_events":
		var count int64
		if err := s.db.Model(&models.JournalEntry{}).
			Where("project_id = ?", projectUUID).
			Count(&count).Error; err != nil {
			return nil, err
		}
		return map[string]interface{}{"count": count}, nil
	default:
		return nil, fmt.Errorf("unknown memory tool: %s", toolName)
	}
}
