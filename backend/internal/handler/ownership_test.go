package handler

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Ijon6k/Taskure/apps/api/internal/middleware"
	"github.com/gin-gonic/gin"
)

func TestRequireStorageOwnerRejectsUnauthorizedOrInvalidPaths(t *testing.T) {
	gin.SetMode(gin.TestMode)
	c := &Container{DB: nil}

	r := gin.New()
	r.GET("/storage/*filepath", func(ctx *gin.Context) {
		ctx.Set(middleware.CtxUserID, "user-1")
		ctx.Next()
	}, c.RequireStorageOwner(), func(ctx *gin.Context) {
		ctx.Status(http.StatusOK)
	})

	paths := []string{
		"/storage/",
		"/storage/kanban-uploads/",
		"/storage/kanban-uploads/..%2fsecrets",
		"/storage/unknown/file.png",
		"/storage/kanban-uploads/projects/proj-1/file.png",
		"/storage/kanban-uploads/tasks/task-1/file.png",
		"/storage/kanban-uploads/banners/banner-1.webp",
	}

	for _, p := range paths {
		req := httptest.NewRequest(http.MethodGet, p, nil)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusNotFound {
			t.Fatalf("path %q expected 404 when unowned/invalid, got %d", p, w.Code)
		}
	}
}
