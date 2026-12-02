import json
import unittest

from services.ai.orchestrator.tool_registry import ToolRegistry
from services.ai.services.parser import DocumentParseError, MAX_JSON_BYTES, parse_bytes


class ParserTests(unittest.TestCase):
    def test_parse_json_pretty(self):
        raw = json.dumps({"project": "kanban", "items": [1, 2]}).encode("utf-8")
        out = parse_bytes("config.json", raw)
        self.assertIn('"project": "kanban"', out)

    def test_parse_json_size_limit(self):
        oversized = b"{" + b"a" * MAX_JSON_BYTES + b"}"
        with self.assertRaises(DocumentParseError):
            parse_bytes("big.json", oversized)

    def test_parse_markdown(self):
        out = parse_bytes("notes.md", b"# Heading\n\nBody")
        self.assertEqual(out, "# Heading\n\nBody")

    def test_unsupported_extension(self):
        with self.assertRaises(DocumentParseError):
            parse_bytes("archive.zip", b"PK")


class ToolRegistryTests(unittest.TestCase):
    def test_thinking_mode_read_only_tools(self):
        reg = ToolRegistry()
        names = {t.name for t in reg.get_tools_for_mode("thinking")}
        self.assertIn("focus_get", names)
        self.assertIn("asset_list", names)
        self.assertIn("rag_search", names)
        self.assertIn("task_search", names)
        self.assertNotIn("task_create", names)
        self.assertNotIn("task_delete", names)

    def test_task_update_has_due_date_and_tags(self):
        reg = ToolRegistry()
        tool = reg._tools.get("task_update")
        self.assertIsNotNone(tool)
        props = tool.parameters["properties"]
        self.assertIn("due_date", props)
        self.assertIn("tags", props)


if __name__ == "__main__":
    unittest.main()

