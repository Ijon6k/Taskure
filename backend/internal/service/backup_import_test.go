package service

import (
	"archive/zip"
	"bytes"
	"errors"
	"testing"

	"github.com/Ijon6k/Taskure/apps/api/internal/models"
	"gorm.io/datatypes"
)

func TestBuildBoardTreePreservesBehaviorAndStatus(t *testing.T) {
	svc := &importService{}
	tree, err := svc.buildBoardTree(ImportBoardInput{
		Columns: []ImportColumnInput{
			{
				Name:     "Done",
				Behavior: "completed",
				Tasks: []ImportTaskInput{
					{Title: "Finished task"},
				},
			},
			{
				Name: "Backlog",
				Tasks: []ImportTaskInput{
					{Title: "Open task", Priority: "high"},
					{Title: "Closed early", Status: "done"},
				},
			},
		},
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(tree.Columns) != 2 {
		t.Fatalf("expected 2 columns, got %d", len(tree.Columns))
	}
	if tree.Columns[0].Column.Behavior != models.ColumnBehaviorCompleted {
		t.Errorf("expected Done column behavior=completed, got %q", tree.Columns[0].Column.Behavior)
	}
	if tree.Columns[0].Tasks[0].Task.Status != "done" {
		t.Errorf("expected task in completed column to default status=done, got %q", tree.Columns[0].Tasks[0].Task.Status)
	}
	if tree.Columns[1].Column.Behavior != models.ColumnBehaviorActive {
		t.Errorf("expected Backlog column behavior=active, got %q", tree.Columns[1].Column.Behavior)
	}
	if tree.Columns[1].Tasks[0].Task.Status != "todo" {
		t.Errorf("expected Open task status=todo, got %q", tree.Columns[1].Tasks[0].Task.Status)
	}
	if tree.Columns[1].Tasks[1].Task.Status != "done" {
		t.Errorf("expected Closed early status=done, got %q", tree.Columns[1].Tasks[1].Task.Status)
	}
}

func TestOpenSafeZIPRejectsZipSlip(t *testing.T) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create("../etc/passwd")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = w.Write([]byte("root:x:0:0"))
	_ = zw.Close()

	_, _, err = openSafeZIP(bytes.NewReader(buf.Bytes()), int64(buf.Len()))
	if !errors.Is(err, ErrInvalidBackupArchive) {
		t.Fatalf("expected ErrInvalidBackupArchive for zip-slip path, got %v", err)
	}
}

func TestOpenSafeZIPReadsValidEntries(t *testing.T) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	_ = writeBytesEntry(zw, "project.json", []byte(`{"name":"Demo"}`))
	_ = writeBytesEntry(zw, "notebook/01-welcome.md", []byte("# Welcome"))
	_ = zw.Close()

	_, files, err := openSafeZIP(bytes.NewReader(buf.Bytes()), int64(buf.Len()))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if _, ok := files["project.json"]; !ok {
		t.Fatal("missing project.json entry")
	}
	if _, ok := files["notebook/01-welcome.md"]; !ok {
		t.Fatal("missing notebook/01-welcome.md entry")
	}
}

func TestExtractPortableOverviewAndResources(t *testing.T) {
	rawSettings := datatypes.JSON(`{
		"target_goal": "Ship v0.1",
		"strategy_notes": "Keep it minimal",
		"resources": [
			{"id": "r1", "title": "spec.pdf", "type": "file", "object_key": "resources/abc.pdf", "url": "/api/storage/kanban-uploads/resources/abc.pdf"},
			{"id": "r2", "title": "Figma", "type": "link", "url": "https://figma.com/file/123"}
		]
	}`)

	entries := extractResourceEntries(rawSettings)
	if len(entries) != 1 || entries[0].objectKey != "resources/abc.pdf" {
		t.Fatalf("expected 1 binary resource entry, got %+v", entries)
	}

	overview := extractPortableOverview(rawSettings)
	if overview["target_goal"] != "Ship v0.1" {
		t.Fatalf("expected target_goal preserved, got %+v", overview)
	}
	links, ok := overview["resources"].([]interface{})
	if !ok || len(links) != 1 {
		t.Fatalf("expected 1 external link kept in portable overview, got %+v", overview["resources"])
	}
}

