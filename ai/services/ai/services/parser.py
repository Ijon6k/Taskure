import io
import json
from pathlib import Path

MAX_DOC_BYTES = 5 * 1024 * 1024
MAX_JSON_BYTES = 512 * 1024


class DocumentParseError(Exception):
    def __init__(self, message: str, file_path: str, cause: Exception | None = None):
        super().__init__(message)
        self.file_path = file_path
        self.cause = cause


def parse_document(file_path: str) -> str:
    path = Path(file_path)
    if not path.exists():
        raise DocumentParseError(f"File not found: {file_path}", file_path)
    return parse_bytes(path.name, path.read_bytes())


def parse_bytes(filename: str, data: bytes) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix == ".json":
        if len(data) > MAX_JSON_BYTES:
            raise DocumentParseError(f"JSON file exceeds {MAX_JSON_BYTES} bytes limit", filename)
    elif len(data) > MAX_DOC_BYTES:
        raise DocumentParseError(f"Document exceeds {MAX_DOC_BYTES} bytes limit", filename)

    handlers = {
        ".pdf": _parse_pdf_bytes,
        ".docx": _parse_docx_bytes,
        ".md": _parse_plain_bytes,
        ".txt": _parse_plain_bytes,
        ".json": _parse_json_bytes,
    }

    handler = handlers.get(suffix)
    if handler is None:
        raise DocumentParseError(f"Unsupported file type: {suffix}", filename)

    try:
        return handler(data)
    except DocumentParseError:
        raise
    except Exception as exc:
        raise DocumentParseError(f"Failed to parse {suffix} document", filename, exc) from exc


def _parse_pdf_bytes(data: bytes) -> str:
    from PyPDF2 import PdfReader

    reader = PdfReader(io.BytesIO(data))
    parts: list[str] = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            parts.append(text)
    return "\n\n".join(parts)


def _parse_docx_bytes(data: bytes) -> str:
    from docx import Document

    doc = Document(io.BytesIO(data))
    parts: list[str] = []
    for para in doc.paragraphs:
        if para.text:
            parts.append(para.text)
    return "\n\n".join(parts)


def _parse_plain_bytes(data: bytes) -> str:
    return data.decode("utf-8", errors="replace")


def _parse_json_bytes(data: bytes) -> str:
    text = data.decode("utf-8", errors="replace")
    try:
        parsed = json.loads(text)
        return json.dumps(parsed, indent=2, ensure_ascii=False)
    except json.JSONDecodeError:
        return text
