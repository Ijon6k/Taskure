// Barrel for backward compatibility — the import/export domain now lives in
// lib/import-export/ (types, constants, parse, diff, export, apply).
export {
  applyImportCreate,
  applyImportReplace,
  buildProjectJSON,
  buildReplaceDiff,
  deleteAllWorkspaceData,
  exportFullWorkspaceJSON,
  importFullWorkspaceJSON,
  normalizeKey,
  parseImportJSON,
  parseImportObject,
} from "./import-export";
export type {
  BoardMutationCounts,
  ColumnDiff,
  ColumnDiffStatus,
  ExportScope,
  ImportApplyResult,
  ImportDiff,
  ImportKind,
  ParsedChecklistItem,
  ParsedColumn,
  ParsedImport,
  ParsedTask,
  TaskDiffItem,
  WorkspaceBackupPayload,
} from "./import-export";
