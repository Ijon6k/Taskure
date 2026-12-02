# Taskure AI System & Capabilities Guide

This document covers what the AI assistant can do for end users and how the orchestrator, tool calling, RAG indexing, and background workers operate internally.

---

## 1. End-User Guide

### Execution Modes

| Mode | Tools Available | Best For |
| :--- | :--- | :--- |
| **Fast** | None | Quick answers, brainstorming, general Q&A with lowest latency |
| **Thinking** | Read-only tools (`*_search`, `*_get`, `rag_search`, `focus_get`, `asset_list`) | Inspecting board status, reading notebooks, searching docs without modifying data |
| **Plan** | Read + write tools (excluding destructive deletes/clear) | Generating structured Kanban boards (`kanban_generate_plan`), creating tasks, drafting notebook pages |
| **Agent** | Full toolset (including delete & clear board) | Autonomous multi-step execution across boards, subtasks, notebooks, and memory |

### What You Can Ask AI to Do
- **Plan a full Kanban board:** *"Generate a 4-phase backend & frontend launch plan with subtasks."*
- **Manage tasks & subtasks:** *"Create an urgent task in In Progress to rotate JWT keys, due Friday, tagged security."*
- **Write & update Notebooks:** *"Draft an API specification page in Notebook based on our current tasks."*
- **Search uploaded specs & notes:** Upload `.pdf`, `.docx`, `.md`, `.txt`, or `.json` files in **Resources** or write pages in **Notebook** — AI searches relevant chunks via RAG and answers questions about them.

### Bring Your Own Key (BYOK)
- Each user configures their own private AI provider credentials under **Settings → AI Providers** (OpenAI, Anthropic, or OpenAI-compatible endpoints like Ollama / OpenRouter / Groq).
- API keys are encrypted at rest with `ENCRYPTION_KEY` and strictly scoped to the owning user.

---

## 2. System Architecture & Request Flow

AI never connects directly to PostgreSQL or SeaweedFS. All reads, mutations, and vector searches go through the Go API over the internal container network using `X-Internal-Token`:

```mermaid
flowchart LR
  Browser -->|"POST /api/ai/chat (JWT)"| GoAPI["Go API (:4000)"]
  GoAPI -->|"Ownership check + decrypt user key"| PyAI["Python AI (:5000)"]
  PyAI -->|"LLM completion + tool schemas"| Provider["OpenAI / Anthropic / BYOK"]
  Provider -->|"tool_call"| PyAI
  PyAI -->|"POST /api/ai/tools/execute\n(X-Internal-Token)"| GoAPI
  GoAPI --> PG[(PostgreSQL + pgvector)]
```

---

## 3. Tool Calling Reference

Registered in `ai/services/ai/orchestrator/tool_registry.py` and executed by `backend/internal/service/tool_execution_service.go`:

### Task Tools
| Tool | Access | Description |
| :--- | :--- | :--- |
| `task_search` | Read | Search tasks by title/description in the active project |
| `task_get` | Read | Get task details and checklist subtasks |
| `task_create` | Write | Create a task with optional priority and `subtasks` |
| `task_update` | Write | Update `title`, `description`, `priority`, `due_date`, or `tags` |
| `task_move` | Write | Move task to another column |
| `task_delete` | Critical | Delete a task |
| `task_add_subtask` | Write | Add a checklist item to a task |
| `task_update_subtask` | Write | Toggle or rename a checklist item |
| `task_delete_subtask` | Write | Remove a checklist item |

### Column & Project Tools
| Tool | Access | Description |
| :--- | :--- | :--- |
| `column_search` / `column_get` | Read | Search or inspect board columns |
| `column_create` / `column_update` | Write | Create or rename/recolor a column |
| `column_delete` | Critical | Delete a column |
| `project_search` / `project_get` / `project_get_board` | Read | Inspect project metadata or full board |
| `project_update` | Write | Update project name/description |
| `project_clear_board` | Critical | Atomically remove all columns & tasks in the project |
| `focus_get` | Read | Fetch Today's Focus recommendations for the project |
| `asset_list` | Read | List uploaded project resources & external links |

### Notebook, Memory, Journal, RAG, & Planning Tools
| Tool | Access | Description |
| :--- | :--- | :--- |
| `notebook_search` / `notebook_get` | Read | List/search pages or read a specific notebook page |
| `notebook_create` / `notebook_update` | Write | Create or edit a Markdown notebook page |
| `notebook_delete` | Critical | Delete a notebook page |
| `journal_get_recent` / `journal_get_synthesis` | Read | Read activity journal entries or periodic summaries |
| `memory_get` / `memory_update` | Read / Write | Read or update long-term project memory |
| `rag_search` / `rag_get_chunk` | Read | Hybrid vector + FTS search over indexed project chunks |
| `plan_get_cache` / `plan_save_cache` | Read / Write | Read or store cached board plans |
| `kanban_generate_plan` | Write | Atomically generate columns, tasks, and subtasks via Compact DSL |

---

## 4. RAG Pipeline & Background Workers

### Chunking & Indexing
- **Chunker (`ai/services/ai/services/chunker.py`):** Uses `tiktoken` (`cl100k_base`) with `RAG_CHUNK_SIZE=1024` tokens and `RAG_CHUNK_OVERLAP=128` tokens.
- **Sources indexed automatically via Outbox Workers:**
  1. **Notebook pages:** Creating/updating a non-empty page emits `notebook.section_changed`, replacing prior chunks for that page.
  2. **Resources documents:** Uploading `.pdf`, `.docx`, `.md`, `.txt`, or `.json` in the **Resources** tab emits `resource.uploaded`; the worker fetches, parses, chunks, and indexes the document without adding it to Notebook.
  3. **Manual AI Context docs:** Added directly via **Resources → Documentation**.
- **Hybrid Search (`context_repository.go`):** Combines cosine similarity over `pgvector` (`vector(1536)`) with PostgreSQL Full-Text Search (`tsvector`).

### Embedding Model & Fallback
- Default model: `OPENAI_EMBEDDING_MODEL=text-embedding-3-small` (**1536 dimensions**).
- If no OpenAI-compatible key is available for the project owner (e.g. Anthropic-only or local chat model without embeddings), chunks are still stored with `embedding = NULL` and retrieved via **PostgreSQL Full-Text Search**.

### Background Outbox Workers (`ai/services/ai/workers/`)
Started automatically alongside FastAPI in `ai/docker-entrypoint.sh`:
- `indexing_worker.py` — chunks & indexes Notebook pages and Resources files, and cleans up chunks on delete.
- `journal_worker.py` — logs activity journal entries from domain events.
- `memory_worker.py` — periodically synthesizes long-term project memory using the project owner's configured provider.

