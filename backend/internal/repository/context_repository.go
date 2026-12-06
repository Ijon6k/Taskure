package repository

import (
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

// ContextChunkResult extends ProjectContext with the SQL-computed hybrid fusion score.
type ContextChunkResult struct {
	models.ProjectContext
	FusionScore float64 `gorm:"column:fusion_score" json:"fusion_score"`
}

type ContextSourceStatus struct {
	SourceID     string `json:"source_id"`
	ContextType  string `json:"context_type"`
	Chunks       int    `json:"chunks"`
	HasEmbedding bool   `json:"has_embedding"`
	UpdatedAt    string `json:"updated_at"`
}

type ContextRepository interface {
	BatchCreate(chunks []models.ProjectContext) error
	ReplaceBySource(projectID string, sourceID string, chunks []models.ProjectContext) error
	DeleteBySource(projectID string, sourceID string) error
	GetStatusByProject(projectID string) ([]ContextSourceStatus, error)
	FindByID(id string) (*models.ProjectContext, error)
	ListByProject(projectID string, limit int) ([]models.ProjectContext, error)
	DeleteByID(projectID string, id string) error
	HybridSearch(projectID string, query string, embedding datatypes.JSON, topK int, threshold float64) ([]ContextChunkResult, error)
}

type contextRepository struct {
	db *gorm.DB
}

func NewContextRepository(db *gorm.DB) ContextRepository {
	return &contextRepository{db: db}
}

func (r *contextRepository) BatchCreate(chunks []models.ProjectContext) error {
	if len(chunks) == 0 {
		return nil
	}
	var withVec []models.ProjectContext
	var withoutVec []models.ProjectContext
	for _, ch := range chunks {
		if len(ch.Embedding) > 0 && string(ch.Embedding) != "null" {
			withVec = append(withVec, ch)
		} else {
			withoutVec = append(withoutVec, ch)
		}
	}
	if len(withVec) > 0 {
		if err := r.db.CreateInBatches(withVec, len(withVec)).Error; err != nil {
			return err
		}
	}
	if len(withoutVec) > 0 {
		if err := r.db.Omit("embedding").CreateInBatches(withoutVec, len(withoutVec)).Error; err != nil {
			return err
		}
	}
	return nil
}

// DeleteBySource removes all indexed chunks for a specific source_id inside a project.
func (r *contextRepository) DeleteBySource(projectID string, sourceID string) error {
	if projectID == "" || sourceID == "" {
		return nil
	}
	return r.db.Where("project_id = ? AND metadata->>'source_id' = ?", projectID, sourceID).
		Delete(&models.ProjectContext{}).Error
}

// ReplaceBySource atomically replaces all chunks for a source_id inside a project.
func (r *contextRepository) ReplaceBySource(projectID string, sourceID string, chunks []models.ProjectContext) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if sourceID != "" {
			if err := tx.Where("project_id = ? AND metadata->>'source_id' = ?", projectID, sourceID).
				Delete(&models.ProjectContext{}).Error; err != nil {
				return err
			}
		}
		if len(chunks) == 0 {
			return nil
		}
		var withVec []models.ProjectContext
		var withoutVec []models.ProjectContext
		for _, ch := range chunks {
			if len(ch.Embedding) > 0 && string(ch.Embedding) != "null" {
				withVec = append(withVec, ch)
			} else {
				withoutVec = append(withoutVec, ch)
			}
		}
		if len(withVec) > 0 {
			if err := tx.CreateInBatches(withVec, len(withVec)).Error; err != nil {
				return err
			}
		}
		if len(withoutVec) > 0 {
			if err := tx.Omit("embedding").CreateInBatches(withoutVec, len(withoutVec)).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// GetStatusByProject aggregates indexed chunk counts and embedding presence per source_id.
func (r *contextRepository) GetStatusByProject(projectID string) ([]ContextSourceStatus, error) {
	var rows []ContextSourceStatus
	err := r.db.Raw(`
		SELECT
			metadata->>'source_id' AS source_id,
			MAX(context_type) AS context_type,
			COUNT(*)::int AS chunks,
			BOOL_OR(embedding IS NOT NULL) AS has_embedding,
			TO_CHAR(MAX(updated_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
		FROM project_contexts
		WHERE project_id = ? AND COALESCE(metadata->>'source_id', '') <> ''
		GROUP BY metadata->>'source_id'
	`, projectID).Scan(&rows).Error
	return rows, err
}

func (r *contextRepository) FindByID(id string) (*models.ProjectContext, error) {
	var chunk models.ProjectContext
	if err := r.db.Where("id = ? OR public_id = ?", id, id).First(&chunk).Error; err != nil {
		return nil, err
	}
	return &chunk, nil
}

func (r *contextRepository) ListByProject(projectID string, limit int) ([]models.ProjectContext, error) {
	if limit <= 0 || limit > 200 {
		limit = 100
	}
	var chunks []models.ProjectContext
	err := r.db.Select("id, public_id, created_at, updated_at, content, chunk_index, total_chunks, context_type, project_id, metadata").
		Where("project_id = ?", projectID).
		Order("created_at desc").
		Limit(limit).
		Find(&chunks).Error
	return chunks, err
}

func (r *contextRepository) DeleteByID(projectID string, id string) error {
	res := r.db.Where("project_id = ? AND (id = ? OR public_id = ?)", projectID, id, id).
		Delete(&models.ProjectContext{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

// HybridSearch runs the fused vector + FTS query against pgvector.
func (r *contextRepository) HybridSearch(
	projectID string,
	query string,
	embedding datatypes.JSON,
	topK int,
	threshold float64,
) ([]ContextChunkResult, error) {
	if topK <= 0 {
		topK = 5
	}
	if threshold <= 0 {
		threshold = 0.45
	}

	var chunks []ContextChunkResult
	err := r.db.Raw(`
		SELECT * FROM (
			SELECT pc.id, pc.created_at, pc.updated_at, pc.deleted_at, pc.public_id,
			       pc.content, pc.chunk_index, pc.total_chunks, pc.context_type, pc.project_id, pc.metadata,
				(0.7 * GREATEST(0.0, 1 - (pc.embedding <=> ?::vector)) +
				 0.3 * COALESCE(ts_rank(to_tsvector('english', pc.content),
				                        plainto_tsquery('english', ?)), 0)) AS fusion_score
			FROM project_contexts pc
			WHERE pc.project_id = ? AND pc.deleted_at IS NULL
			  AND ((1 - (pc.embedding <=> ?::vector)) >= ? OR (NULLIF(?, '') IS NOT NULL AND to_tsvector('english', pc.content) @@ plainto_tsquery('english', ?)))
		) fused
		WHERE fusion_score > 0
		ORDER BY fusion_score DESC
		LIMIT ?`,
		embedding, query, projectID, embedding, threshold, query, query, topK,
	).Scan(&chunks).Error
	if err != nil {
		return nil, err
	}
	return chunks, nil
}

// ContextChunkInput is the typed input for batch context indexing.
type ContextChunkInput struct {
	Content   string         `json:"content"`
	Embedding datatypes.JSON `json:"embedding"`
	Metadata  datatypes.JSON `json:"metadata"`
}
