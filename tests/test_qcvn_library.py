#!/usr/bin/env python3
"""Kiểm tra tính toàn vẹn của thư viện QCVN đã sinh."""

from __future__ import annotations

import hashlib
import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def digest(path: Path) -> str:
    content = path.read_bytes().replace(b"\r\n", b"\n")
    return hashlib.sha256(content).hexdigest()


class QcvnLibraryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.app = json.loads(
            (ROOT / "app_data.json").read_text(encoding="utf-8")
        )
        cls.entries = cls.app["qcvn_data"]["entries"]
        cls.manifest = json.loads(
            (ROOT / "data/qcvn06/manifest.json").read_text(
                encoding="utf-8"
            )
        )
        cls.mapping = json.loads(
            (ROOT / "data/qcvn06/entry_map.json").read_text(
                encoding="utf-8"
            )
        )
        cls.clause_index = json.loads(
            (ROOT / "data/qcvn06/clause_index.json").read_text(
                encoding="utf-8"
            )
        )

    def test_entry_counts_are_preserved(self) -> None:
        self.assertEqual(len(self.entries), 2026)
        self.assertEqual(len(self.mapping), len(self.entries))
        self.assertEqual(
            self.manifest["entry_count"],
            len(self.entries),
        )

    def test_entry_ids_are_unique_and_mapped(self) -> None:
        ids = [entry["id"] for entry in self.entries]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(set(ids), set(self.mapping))

    def test_parent_references_are_valid(self) -> None:
        ids = set(self.mapping)
        for entry_id, item in self.mapping.items():
            parent_id = item["parent_id"]
            if parent_id:
                self.assertIn(parent_id, ids, entry_id)

    def test_pages_are_inside_source_pdf(self) -> None:
        page_count = self.manifest["pdf_page_count"]
        self.assertEqual(page_count, 183)
        for entry_id, item in self.mapping.items():
            page = item["page"]
            if page is not None:
                self.assertGreaterEqual(page, 1, entry_id)
                self.assertLessEqual(page, page_count, entry_id)

    def test_data_matches_sync_stamp(self) -> None:
        """Dữ liệu ở đây là bản sao; sửa tại PCCC rồi chạy sync_qcvn06_to_web.py."""
        stamp = json.loads(
            (ROOT / "data/qcvn06/sync_manifest.json").read_text(
                encoding="utf-8"
            )
        )
        source = ROOT.parents[2] / "PCCC" / "0. QCVN06"
        self.assertEqual(len(stamp["files"]), 5)
        for name, expected in stamp["files"].items():
            self.assertEqual(digest(ROOT / name), expected, name)
            if source.is_dir():
                self.assertEqual(digest(source / name), expected, name)

    def test_clause_index_points_to_existing_entries(self) -> None:
        ids = set(self.mapping)
        for clause, entry_ids in self.clause_index.items():
            self.assertTrue(clause)
            self.assertTrue(entry_ids)
            self.assertTrue(set(entry_ids) <= ids)

    def test_known_typo_has_canonical_mapping(self) -> None:
        self.assertEqual(
            self.mapping["e_896"]["canonical_clause"],
            "5.1.4.2",
        )
        self.assertEqual(
            self.mapping["e_896"]["original_clause"],
            "5.1.4.2",
        )
        original = next(
            entry for entry in self.entries if entry["id"] == "e_896"
        )
        self.assertEqual(original["clause"], "5.1.4.2")


if __name__ == "__main__":
    unittest.main()
