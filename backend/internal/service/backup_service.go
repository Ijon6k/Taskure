package service

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/Ijon6k/Taskure/apps/api/internal/domain"
	"github.com/Ijon6k/Taskure/apps/api/internal/imageutil"
	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"github.com/Ijon6k/Taskure/apps/api/internal/repository"
	"github.com/Ijon6k/Taskure/apps/api/internal/storage"
	"github.com/Ijon6k/Taskure/apps/api/internal/util"
	"github.com/google/uuid"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

const (
	maxZIPTotalUncompressedBytes int64 = 250 * 1024 * 1024 // 250 MB
	maxZIPJSONEntryBytes         int64 = 10 * 1024 * 1024  // 10 MB
	maxZIPFileEntryBytes         int64 = 50 * 1024 * 1024  // 50 MB
)

var slugNonAlnumRe = regexp.MustCompile(`[^a-z0-9]+`)

// ErrInvalidBackupArchive indicates a corrupt or unsafe backup ZIP upload.
var ErrInvalidBackupArchive = errors.New("invalid backup archive")

// BackupRestoreResult summarizes restored entities from a ZIP upload.
type BackupRestoreResult struct {
	ProjectsRestored  int      `json:"projects_restored"`
	TasksRestored     int      `json:"tasks_restored"`
	NotebooksRestored int      `json:"notebooks_restored"`
	ResourcesRestored int      `json:"resources_restored"`
	ProjectIDs        []string `json:"project_ids,omitempty"`
}

// BackupService provides streaming ZIP export and restore for projects, resources, and workspaces.
type BackupService interface {
	StreamProjectBackupZIP(ctx context.Context, projectIDOrPublicID string, w io.Writer) (string, error)
	StreamProjectResourcesZIP(ctx context.Context, projectIDOrPublicID string, w io.Writer) (string, error)
	StreamWorkspaceBackupZIP(ctx context.Context, userID string, w io.Writer) (string, error)
	RestoreProjectFromZIP(ctx context.Context, userID string, r io.ReaderAt, size int64) (*BackupRestoreResult, error)
	RestoreWorkspaceFromZIP(ctx context.Context, userID string, r io.ReaderAt, size int64) (*BackupRestoreResult, error)
}

type backupService struct {
	db            *gorm.DB
	workspaceRepo repository.WorkspaceRepository
	projectRepo   repository.ProjectRepository
	notebookRepo  repository.NotebookRepository
	importService ImportService
	variantJobs   repository.VariantJobRepository
	storage       storage.StorageService
}

// NewBackupService wires the streaming ZIP backup and restore service.
func NewBackupService(
	db *gorm.DB,
	workspaceRepo repository.WorkspaceRepository,
	projectRepo repository.ProjectRepository,
	notebookRepo repository.NotebookRepository,
	importService ImportService,
	variantJobs repository.VariantJobRepository,
	storageSvc storage.StorageService,
) BackupService {
	return &backupService{
		db:            db,
		workspaceRepo: workspaceRepo,
		projectRepo:   projectRepo,
		notebookRepo:  notebookRepo,
		importService: importService,
		variantJobs:   variantJobs,
		storage:       storageSvc,
	}
}

type backupNotebookManifest struct {
	File     string `json:"file"`
	Title    string `json:"title"`
	IsPinned bool   `json:"is_pinned,omitempty"`
	Position int    `json:"position"`
}

type backupResourceManifest struct {
	File     string `json:"file"`
	Title    string `json:"title"`
	Type     string `json:"type,omitempty"`
	MimeType string `json:"mime_type,omitempty"`
	Size     string `json:"size,omitempty"`
}

type backupProjectPayload struct {
	Type          string                   `json:"type"`
	Name          string                   `json:"name"`
	Description   string                   `json:"description,omitempty"`
	Color         string                   `json:"color,omitempty"`
	Icon          string                   `json:"icon,omitempty"`
	Status        string                   `json:"status,omitempty"`
	Overview      map[string]interface{}   `json:"overview,omitempty"`
	Columns       []ImportColumnInput      `json:"columns"`
	NotebookPages []backupNotebookManifest `json:"notebook_pages,omitempty"`
	ResourceFiles []backupResourceManifest `json:"resource_files,omitempty"`
}

type backupWorkspaceManifest struct {
	Version    int                    `json:"version"`
	App        string                 `json:"app"`
	ExportedAt string                 `json:"exported_at"`
	Workspace  map[string]interface{} `json:"workspace"`
	Projects   []string               `json:"projects"`
}

func (s *backupService) StreamProjectBackupZIP(ctx context.Context, projectIDOrPublicID string, w io.Writer) (string, error) {
	project, err := s.projectRepo.FindProject(projectIDOrPublicID)
	if err != nil {
		return "", err
	}

	zw := zip.NewWriter(w)
	if err := s.writeProjectToZIP(ctx, zw, project, "", true); err != nil {
		_ = zw.Close()
		return "", err
	}
	if err := zw.Close(); err != nil {
		return "", err
	}

	filename := fmt.Sprintf("taskure-project-%s-%s.zip", sanitizeSlug(project.Name), time.Now().Format("2006-01-02"))
	return filename, nil
}

func (s *backupService) StreamProjectResourcesZIP(ctx context.Context, projectIDOrPublicID string, w io.Writer) (string, error) {
	project, err := s.projectRepo.FindProject(projectIDOrPublicID)
	if err != nil {
		return "", err
	}

	zw := zip.NewWriter(w)
	if err := s.writeProjectToZIP(ctx, zw, project, "", false); err != nil {
		_ = zw.Close()
		return "", err
	}
	if err := zw.Close(); err != nil {
		return "", err
	}

	filename := fmt.Sprintf("taskure-resources-%s-%s.zip", sanitizeSlug(project.Name), time.Now().Format("2006-01-02"))
	return filename, nil
}

func (s *backupService) StreamWorkspaceBackupZIP(ctx context.Context, userID string, w io.Writer) (string, error) {
	ws, err := s.workspaceRepo.EnsureWorkspaceForUser(userID)
	if err != nil {
		return "", err
	}

	lightProjects, _, err := s.projectRepo.ListProjectsLight(ws.ID, "", "", false, 1000, 0)
	if err != nil {
		return "", err
	}

	zw := zip.NewWriter(w)
	usedProjectSlugs := make(map[string]int, len(lightProjects))
	projectDirs := make([]string, 0, len(lightProjects))

	for _, lp := range lightProjects {
		fullProj, err := s.projectRepo.FindProject(lp.ID)
		if err != nil {
			continue
		}
		slug := uniqueSlug(sanitizeSlug(fullProj.Name), usedProjectSlugs)
		projectDirs = append(projectDirs, slug)
		if err := s.writeProjectToZIP(ctx, zw, fullProj, path.Join("projects", slug)+"/", true); err != nil {
			_ = zw.Close()
			return "", err
		}
	}

	wsInfo := map[string]interface{}{
		"name":        ws.Name,
		"description": ws.Description,
	}
	if len(ws.Settings) > 0 {
		var settingsMap map[string]interface{}
		if err := json.Unmarshal(ws.Settings, &settingsMap); err == nil {
			if lib, ok := settingsMap["tag_library"]; ok {
				wsInfo["tag_library"] = lib
			}
		}
	}

	manifest := backupWorkspaceManifest{
		Version:    1,
		App:        "Taskure",
		ExportedAt: time.Now().UTC().Format(time.RFC3339),
		Workspace:  wsInfo,
		Projects:   projectDirs,
	}
	if err := writeJSONEntry(zw, "manifest.json", manifest); err != nil {
		_ = zw.Close()
		return "", err
	}

	if err := zw.Close(); err != nil {
		return "", err
	}

	filename := fmt.Sprintf("taskure-workspace-%s.zip", time.Now().Format("2006-01-02"))
	return filename, nil
}

func (s *backupService) writeProjectToZIP(
	ctx context.Context,
	zw *zip.Writer,
	project *models.Project,
	prefix string,
	includeBoardAndNotes bool,
) error {
	var resourceManifest []backupResourceManifest
	usedResourceNames := make(map[string]int)

	// Stream uploaded overview resource files (originals only; skip derived WebP thumbnails).
	for _, entry := range extractResourceEntries(project.Settings) {
		if entry.objectKey == "" {
			continue
		}
		arcName := uniqueFilename(sanitizeFilename(entry.title, "resource"), usedResourceNames)
		entryPath := prefix + path.Join("resources", arcName)
		if err := s.copyStorageObjectToZIP(ctx, zw, entry.objectKey, entryPath); err != nil {
			continue
		}
		resourceManifest = append(resourceManifest, backupResourceManifest{
			File:     path.Join("resources", arcName),
			Title:    entry.title,
			Type:     entry.resType,
			MimeType: entry.mimeType,
			Size:     entry.size,
		})
	}

	// Stream task attachments.
	usedAttachNames := make(map[string]int)
	for _, col := range project.Columns {
		for _, task := range col.Tasks {
			taskSlug := sanitizeSlug(task.Title)
			for _, att := range task.Attachments {
				objKey := att.StorageKey
				if objKey == "" {
					continue
				}
				arcName := uniqueFilename(sanitizeFilename(att.Filename, "attachment"), usedAttachNames)
				entryPath := prefix + path.Join("attachments", taskSlug, arcName)
				_ = s.copyStorageObjectToZIP(ctx, zw, objKey, entryPath)
			}
		}
	}

	if !includeBoardAndNotes {
		return nil
	}

	// Build portable project.json (overview links preserved; uploaded storage resources rebuilt on restore).
	overview := extractPortableOverview(project.Settings)
	cols := make([]ImportColumnInput, 0, len(project.Columns))
	for _, col := range project.Columns {
		tasks := make([]ImportTaskInput, 0, len(col.Tasks))
		for _, task := range col.Tasks {
			var tags []string
			if len(task.Tags) > 0 {
				_ = json.Unmarshal(task.Tags, &tags)
			}
			checklist := make([]ImportChecklistInput, 0, len(task.ChecklistItems))
			for _, item := range task.ChecklistItems {
				checklist = append(checklist, ImportChecklistInput{
					Title:       item.Title,
					IsCompleted: item.IsCompleted,
				})
			}
			dueDate := ""
			if task.DueDate != nil {
				dueDate = task.DueDate.UTC().Format(time.RFC3339)
			}
			tasks = append(tasks, ImportTaskInput{
				Title:       task.Title,
				Description: task.Description,
				Priority:    task.Priority,
				Status:      task.Status,
				DueDate:     dueDate,
				Tags:        tags,
				Checklist:   checklist,
			})
		}
		cols = append(cols, ImportColumnInput{
			Name:     col.Name,
			Color:    col.Color,
			Behavior: col.Behavior,
			Tasks:    tasks,
		})
	}

	// Write Notebook pages as clean .md files.
	var nbManifest []backupNotebookManifest
	pages, err := s.notebookRepo.ListByProjectWithContent(project.ID, 500)
	if err == nil {
		usedPageSlugs := make(map[string]int, len(pages))
		for i, page := range pages {
			slug := uniqueSlug(sanitizeSlug(page.Title), usedPageSlugs)
			relFile := path.Join("notebook", fmt.Sprintf("%02d-%s.md", i+1, slug))
			if err := writeBytesEntry(zw, prefix+relFile, []byte(page.Content)); err != nil {
				return err
			}
			nbManifest = append(nbManifest, backupNotebookManifest{
				File:     relFile,
				Title:    page.Title,
				IsPinned: page.IsPinned,
				Position: page.Position,
			})
		}
	}

	payload := backupProjectPayload{
		Type:          "project",
		Name:          project.Name,
		Description:   project.Description,
		Color:         project.Color,
		Icon:          project.Icon,
		Status:        project.Status,
		Overview:      overview,
		Columns:       cols,
		NotebookPages: nbManifest,
		ResourceFiles: resourceManifest,
	}

	return writeJSONEntry(zw, prefix+"project.json", payload)
}

func (s *backupService) RestoreProjectFromZIP(ctx context.Context, userID string, r io.ReaderAt, size int64) (*BackupRestoreResult, error) {
	zr, files, err := openSafeZIP(r, size)
	if err != nil {
		return nil, err
	}
	_ = zr

	// Support direct project.json at root OR single project inside projects/<slug>/project.json
	prefix := ""
	if _, ok := files["project.json"]; !ok {
		prefixes := collectProjectPrefixes(files)
		if len(prefixes) == 0 {
			return nil, fmt.Errorf("%w: missing project.json", ErrInvalidBackupArchive)
		}
		prefix = prefixes[0]
	}

	res := &BackupRestoreResult{}
	if err := s.restoreOneProjectPrefix(ctx, userID, prefix, files, res); err != nil {
		return nil, err
	}
	return res, nil
}

func (s *backupService) RestoreWorkspaceFromZIP(ctx context.Context, userID string, r io.ReaderAt, size int64) (*BackupRestoreResult, error) {
	_, files, err := openSafeZIP(r, size)
	if err != nil {
		return nil, err
	}

	res := &BackupRestoreResult{}

	// Restore workspace tag_library from manifest.json when present.
	if mf, ok := files["manifest.json"]; ok {
		raw, err := readZIPEntryBytes(mf, maxZIPJSONEntryBytes)
		if err != nil {
			return nil, err
		}
		var manifest backupWorkspaceManifest
		if err := json.Unmarshal(raw, &manifest); err == nil {
			if lib, exists := manifest.Workspace["tag_library"]; exists && lib != nil {
				if ws, wsErr := s.workspaceRepo.EnsureWorkspaceForUser(userID); wsErr == nil {
					settingsMap := map[string]interface{}{}
					if len(ws.Settings) > 0 {
						_ = json.Unmarshal(ws.Settings, &settingsMap)
					}
					settingsMap["tag_library"] = lib
					if b, mErr := json.Marshal(settingsMap); mErr == nil {
						_ = s.workspaceRepo.UpdateWorkspace(ws, map[string]interface{}{"settings": datatypes.JSON(b)})
					}
				}
			}
		}
	}

	prefixes := collectProjectPrefixes(files)
	if len(prefixes) == 0 {
		if _, ok := files["project.json"]; ok {
			prefixes = []string{""}
		}
	}
	if len(prefixes) == 0 {
		return nil, fmt.Errorf("%w: no project.json entries found in archive", ErrInvalidBackupArchive)
	}

	for _, prefix := range prefixes {
		if err := s.restoreOneProjectPrefix(ctx, userID, prefix, files, res); err != nil {
			return nil, err
		}
	}

	return res, nil
}

func (s *backupService) restoreOneProjectPrefix(
	ctx context.Context,
	userID string,
	prefix string,
	files map[string]*zip.File,
	res *BackupRestoreResult,
) error {
	projFile, ok := files[prefix+"project.json"]
	if !ok {
		return fmt.Errorf("%w: missing %sproject.json", ErrInvalidBackupArchive, prefix)
	}
	rawProj, err := readZIPEntryBytes(projFile, maxZIPJSONEntryBytes)
	if err != nil {
		return err
	}

	var payload backupProjectPayload
	if err := json.Unmarshal(rawProj, &payload); err != nil {
		return fmt.Errorf("%w: invalid project.json: %v", ErrInvalidBackupArchive, err)
	}

	// Build notebook pages from manifest or fallback to any .md files under notebook/.
	var nbInputs []ImportNotebookPageInput
	handledMD := make(map[string]bool)
	for _, nm := range payload.NotebookPages {
		fullEntry := prefix + strings.TrimPrefix(path.Clean(nm.File), "./")
		zf, exists := files[fullEntry]
		if !exists {
			continue
		}
		handledMD[fullEntry] = true
		contentBytes, err := readZIPEntryBytes(zf, maxZIPJSONEntryBytes)
		if err != nil {
			continue
		}
		nbInputs = append(nbInputs, ImportNotebookPageInput{
			Title:    nm.Title,
			Content:  string(contentBytes),
			IsPinned: nm.IsPinned,
		})
	}
	var extraMDs []string
	nbPrefix := prefix + "notebook/"
	for name := range files {
		if strings.HasPrefix(name, nbPrefix) && strings.HasSuffix(strings.ToLower(name), ".md") && !handledMD[name] {
			extraMDs = append(extraMDs, name)
		}
	}
	sort.Strings(extraMDs)
	for _, name := range extraMDs {
		contentBytes, err := readZIPEntryBytes(files[name], maxZIPJSONEntryBytes)
		if err != nil {
			continue
		}
		base := strings.TrimSuffix(path.Base(name), filepath.Ext(name))
		nbInputs = append(nbInputs, ImportNotebookPageInput{
			Title:   base,
			Content: string(contentBytes),
		})
	}

	// Re-upload resource files to SeaweedFS / local storage and attach to overview.resources.
	overview := payload.Overview
	if overview == nil {
		overview = make(map[string]interface{})
	}
	var restoredResources []interface{}
	if existingLinks, ok := overview["resources"].([]interface{}); ok {
		restoredResources = append(restoredResources, existingLinks...)
	}

	type pendingIndexResource struct {
		id, title, objectKey, mimeType string
	}
	var pendingIndex []pendingIndexResource

	resByFile := make(map[string]backupResourceManifest, len(payload.ResourceFiles))
	for _, rm := range payload.ResourceFiles {
		resByFile[prefix+strings.TrimPrefix(path.Clean(rm.File), "./")] = rm
	}
	var resourceEntryNames []string
	resPrefix := prefix + "resources/"
	for name := range files {
		if strings.HasPrefix(name, resPrefix) && !strings.HasSuffix(name, "/") {
			resourceEntryNames = append(resourceEntryNames, name)
		}
	}
	sort.Strings(resourceEntryNames)

	for _, entryName := range resourceEntryNames {
		zf := files[entryName]
		fileBytes, err := readZIPEntryBytes(zf, maxZIPFileEntryBytes)
		if err != nil {
			continue
		}
		fileName := path.Base(entryName)
		title := fileName
		mimeType := mime.TypeByExtension(strings.ToLower(filepath.Ext(fileName)))
		if meta, has := resByFile[entryName]; has {
			if meta.Title != "" {
				title = meta.Title
			}
			if meta.MimeType != "" {
				mimeType = meta.MimeType
			}
		}
		if mimeType == "" {
			mimeType = "application/octet-stream"
		}

		ext := filepath.Ext(fileName)
		objectKey := fmt.Sprintf("resources/%s%s", uuid.New().String(), ext)
		publicURL := fmt.Sprintf("/api/storage/kanban-uploads/%s", objectKey)

		if s.storage != nil {
			upRes, upErr := s.storage.UploadFile(ctx, objectKey, bytes.NewReader(fileBytes), int64(len(fileBytes)), mimeType)
			if upErr != nil {
				continue
			}
			objectKey = upRes.ObjectKey
			publicURL = upRes.PublicURL
		} else {
			localPath := filepath.Join("storage", "kanban-uploads", objectKey)
			if mkErr := os.MkdirAll(filepath.Dir(localPath), 0o755); mkErr != nil {
				continue
			}
			if wrErr := os.WriteFile(localPath, fileBytes, 0o644); wrErr != nil {
				continue
			}
		}

		previewURL := ""
		if s.storage != nil && imageutil.IsPreviewableImage(mimeType) && int64(len(fileBytes)) <= imageutil.MaxVariantSourceBytes {
			previewURL = fmt.Sprintf("%s?w=%d", s.storage.GetPublicURL(objectKey), storage.PreviewWidth)
			_ = s.variantJobs.Create(&models.ImageVariantJob{ObjectKey: objectKey})
		}

		resType := "file"
		if strings.HasPrefix(mimeType, "image/") || isImageExt(ext) {
			resType = "image"
		}
		resID := "res_" + uuid.New().String()[:8]
		restoredResources = append(restoredResources, map[string]interface{}{
			"id":          resID,
			"title":       title,
			"url":         publicURL,
			"preview_url": previewURL,
			"type":        resType,
			"size":        util.FormatFileSize(int64(len(fileBytes))),
			"mime_type":   mimeType,
			"created_at":  time.Now().Format(time.RFC3339),
			"object_key":  objectKey,
		})
		res.ResourcesRestored++

		if isIndexableResource(title, int64(len(fileBytes))) {
			pendingIndex = append(pendingIndex, pendingIndexResource{
				id: resID, title: title, objectKey: objectKey, mimeType: mimeType,
			})
		}
	}

	if len(restoredResources) > 0 {
		overview["resources"] = restoredResources
	}

	importInput := ImportBoardInput{
		Name:          payload.Name,
		Description:   payload.Description,
		Color:         payload.Color,
		Icon:          payload.Icon,
		Status:        payload.Status,
		Overview:      overview,
		Columns:       payload.Columns,
		NotebookPages: nbInputs,
	}

	importRes, err := s.importService.ImportProjectForUser(userID, importInput)
	if err != nil {
		return err
	}

	res.ProjectsRestored++
	res.TasksRestored += importRes.Counts.TasksAdded
	res.NotebooksRestored += len(nbInputs)
	res.ProjectIDs = append(res.ProjectIDs, importRes.Project.PublicID)

	// Emit outbox events for restored indexable resources & notebook pages so RAG indexes them.
	for _, pr := range pendingIndex {
		_ = domain.EmitEvent(s.db, nil, "resource", pr.id, "resource.uploaded", map[string]string{
			"resource_id": pr.id,
			"project_id":  importRes.Project.ID,
			"title":       pr.title,
			"file_name":   pr.title,
			"object_key":  pr.objectKey,
			"mime_type":   pr.mimeType,
		})
	}
	if pages, pErr := s.notebookRepo.ListByProjectWithContent(importRes.Project.ID, 500); pErr == nil {
		for _, page := range pages {
			if page.Content != "" {
				_ = domain.EmitEvent(s.db, nil, "notebook", page.ID, "notebook.section_changed", map[string]string{
					"notebook_id": page.ID,
					"page_id":     page.ID,
					"page_title":  page.Title,
					"project_id":  importRes.Project.ID,
					"content":     page.Content,
				})
			}
		}
	}

	return nil
}

// ── helpers ───────────────────────────────────────────────────────────────────

type extractedResourceEntry struct {
	title, objectKey, resType, mimeType, size string
}

func extractResourceEntries(settings datatypes.JSON) []extractedResourceEntry {
	if len(settings) == 0 {
		return nil
	}
	var m map[string]interface{}
	if err := json.Unmarshal(settings, &m); err != nil {
		return nil
	}
	rawList, ok := m["resources"].([]interface{})
	if !ok {
		return nil
	}
	out := make([]extractedResourceEntry, 0, len(rawList))
	for _, r := range rawList {
		rm, ok := r.(map[string]interface{})
		if !ok {
			continue
		}
		resType, _ := rm["type"].(string)
		urlStr, _ := rm["url"].(string)
		objKey, _ := rm["object_key"].(string)
		if objKey == "" {
			objKey = extractObjectKeyFromURL(urlStr)
		}
		if objKey == "" || resType == "link" {
			continue
		}
		title, _ := rm["title"].(string)
		mimeType, _ := rm["mime_type"].(string)
		sizeStr, _ := rm["size"].(string)
		out = append(out, extractedResourceEntry{
			title:     title,
			objectKey: objKey,
			resType:   resType,
			mimeType:  mimeType,
			size:      sizeStr,
		})
	}
	return out
}

func extractPortableOverview(settings datatypes.JSON) map[string]interface{} {
	if len(settings) == 0 {
		return nil
	}
	var m map[string]interface{}
	if err := json.Unmarshal(settings, &m); err != nil {
		return nil
	}
	out := make(map[string]interface{})
	for _, k := range []string{"target_goal", "target_date", "strategy_notes", "tags", "banner_url"} {
		if v, ok := m[k]; ok && v != nil {
			out[k] = v
		}
	}
	// Preserve external link resources inside overview.resources (binary files are backed up in resources/).
	if rawRes, ok := m["resources"].([]interface{}); ok {
		var links []interface{}
		for _, r := range rawRes {
			rm, ok := r.(map[string]interface{})
			if !ok {
				continue
			}
			objKey, _ := rm["object_key"].(string)
			urlStr, _ := rm["url"].(string)
			if objKey == "" && extractObjectKeyFromURL(urlStr) == "" {
				links = append(links, rm)
			}
		}
		if len(links) > 0 {
			out["resources"] = links
		}
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

func extractObjectKeyFromURL(urlStr string) string {
	if idx := strings.Index(urlStr, "/storage/kanban-uploads/"); idx >= 0 {
		key := urlStr[idx+len("/storage/kanban-uploads/"):]
		if q := strings.IndexByte(key, '?'); q >= 0 {
			key = key[:q]
		}
		return strings.TrimPrefix(key, "/")
	}
	return ""
}

func (s *backupService) copyStorageObjectToZIP(ctx context.Context, zw *zip.Writer, objectKey string, zipPath string) error {
	if objectKey == "" || strings.Contains(objectKey, "..") {
		return fmt.Errorf("invalid object key")
	}
	var reader io.ReadCloser
	var err error
	if s.storage != nil {
		reader, err = s.storage.GetObject(ctx, objectKey)
	} else {
		reader, err = os.Open(filepath.Join("storage", "kanban-uploads", objectKey))
	}
	if err != nil {
		return err
	}
	defer reader.Close()

	fw, err := zw.Create(zipPath)
	if err != nil {
		return err
	}
	_, err = io.Copy(fw, reader)
	return err
}

func writeJSONEntry(zw *zip.Writer, name string, payload any) error {
	data, err := json.MarshalIndent(payload, "", "  ")
	if err != nil {
		return err
	}
	return writeBytesEntry(zw, name, data)
}

func writeBytesEntry(zw *zip.Writer, name string, data []byte) error {
	fw, err := zw.Create(name)
	if err != nil {
		return err
	}
	_, err = fw.Write(data)
	return err
}

func openSafeZIP(r io.ReaderAt, size int64) (*zip.Reader, map[string]*zip.File, error) {
	zr, err := zip.NewReader(r, size)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrInvalidBackupArchive, err)
	}
	files := make(map[string]*zip.File, len(zr.File))
	var totalUncompressed uint64
	for _, f := range zr.File {
		clean := path.Clean(strings.ReplaceAll(f.Name, "\\", "/"))
		if clean == "." || strings.HasPrefix(clean, "/") || strings.HasPrefix(clean, "..") || strings.Contains(clean, "\x00") {
			return nil, nil, fmt.Errorf("%w: unsafe entry path %q", ErrInvalidBackupArchive, f.Name)
		}
		totalUncompressed += f.UncompressedSize64
		if totalUncompressed > uint64(maxZIPTotalUncompressedBytes) {
			return nil, nil, fmt.Errorf("%w: archive exceeds max uncompressed limit", ErrInvalidBackupArchive)
		}
		if !f.FileInfo().IsDir() {
			files[clean] = f
		}
	}
	return zr, files, nil
}

func readZIPEntryBytes(f *zip.File, maxBytes int64) ([]byte, error) {
	if f.UncompressedSize64 > uint64(maxBytes) {
		return nil, fmt.Errorf("%w: entry %q exceeds size limit", ErrInvalidBackupArchive, f.Name)
	}
	rc, err := f.Open()
	if err != nil {
		return nil, err
	}
	defer rc.Close()

	limited := io.LimitReader(rc, maxBytes+1)
	data, err := io.ReadAll(limited)
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maxBytes {
		return nil, fmt.Errorf("%w: entry %q exceeds size limit", ErrInvalidBackupArchive, f.Name)
	}
	return data, nil
}

func collectProjectPrefixes(files map[string]*zip.File) []string {
	var prefixes []string
	for name := range files {
		if strings.HasPrefix(name, "projects/") && strings.HasSuffix(name, "/project.json") {
			prefixes = append(prefixes, strings.TrimSuffix(name, "project.json"))
		}
	}
	sort.Strings(prefixes)
	return prefixes
}

func sanitizeSlug(name string) string {
	s := strings.ToLower(strings.TrimSpace(name))
	s = slugNonAlnumRe.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	if s == "" {
		return "item"
	}
	return s
}

func sanitizeFilename(name, fallback string) string {
	base := filepath.Base(strings.TrimSpace(name))
	base = strings.ReplaceAll(base, "/", "_")
	base = strings.ReplaceAll(base, "\\", "_")
	if base == "" || base == "." || base == ".." {
		return fallback
	}
	return base
}

func uniqueSlug(base string, used map[string]int) string {
	used[base]++
	if used[base] == 1 {
		return base
	}
	return fmt.Sprintf("%s-%d", base, used[base])
}

func uniqueFilename(name string, used map[string]int) string {
	used[name]++
	if used[name] == 1 {
		return name
	}
	ext := filepath.Ext(name)
	stem := strings.TrimSuffix(name, ext)
	return fmt.Sprintf("%s-%d%s", stem, used[name], ext)
}
