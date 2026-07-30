#!/usr/bin/env python3
"""Sinh thư viện Markdown và mapping QCVN 06 từ app_data.json.

Nội dung tra cứu vẫn lấy từ app_data.json. PDF và báo cáo bookmark chỉ được dùng
để bổ sung số trang, kiểm tra điều khoản và tạo liên kết truy xuất ổn định.

Ví dụ:
    python scripts/build_qcvn_library.py \
        --app-data app_data.json \
        --pdf /path/to/QCVN06.pdf \
        --bookmark-report /path/to/bookmarks.csv \
        --enrich-app-data
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable


STRUCTURED_CLAUSE_RE = re.compile(
    r"^(?:[1-7]|[A-I])(?:\.\d+[a-z]?)+$",
    re.IGNORECASE,
)
LEADING_CLAUSE_RE = re.compile(
    r"^\s*>?\s*(?P<clause>(?:[1-7]|[A-I])(?:\.\d+[a-z]?)+)\.?\s+",
    re.IGNORECASE,
)

# Lỗi gõ đã được đối chiếu trực tiếp với PDF: giữa 5.1.4.1 và 5.1.4.3.
KNOWN_CLAUSE_ALIASES = {
    "5.1.42": "5.1.4.2",
}


@dataclass(frozen=True)
class PageMatch:
    page: int | None
    method: str
    confidence: str


def normalize_text(value: str) -> str:
    value = unicodedata.normalize("NFD", value).lower().replace("đ", "d")
    value = "".join(
        character
        for character in value
        if unicodedata.category(character) != "Mn"
    )
    return re.sub(r"[^a-z0-9]+", " ", value).strip()


def normalize_clause(value: str | None) -> str | None:
    if not value:
        return None
    value = value.strip().rstrip(".")
    if STRUCTURED_CLAUSE_RE.fullmatch(value):
        if value[0].isalpha():
            value = value[0].upper() + value[1:]
        return value
    return value


def canonical_clause(entry: dict[str, Any]) -> tuple[str | None, str | None]:
    explicit = normalize_clause(entry.get("clause"))
    derived = None
    if not explicit:
        match = LEADING_CLAUSE_RE.match(entry.get("text", ""))
        if match:
            derived = normalize_clause(match.group("clause"))
    source = explicit or derived
    return KNOWN_CLAUSE_ALIASES.get(source, source), derived


def section_id(entry: dict[str, Any]) -> str:
    return f"{entry['section_type']}:{entry['section_key']}"


def section_slug(entry: dict[str, Any], order: int) -> str:
    if entry["section_type"] == "phan":
        suffix = f"phan-{entry['section_key']}"
    elif entry["section_type"] == "phu_luc":
        suffix = f"phu-luc-{str(entry['section_key']).lower()}"
    else:
        suffix = "tai-lieu-tham-khao"
    return f"{order:02d}-{suffix}.md"


def strip_leading_clause(text: str, clause: str | None) -> str:
    text = text.strip()
    if text.startswith(">"):
        text = text[1:].lstrip()
    text = text.replace("~~", "")
    if clause:
        pattern = re.compile(
            rf"^{re.escape(clause)}\.?\s*",
            re.IGNORECASE,
        )
        text = pattern.sub("", text, count=1)
    return text.strip()


def load_bookmark_pages(path: Path | None) -> dict[str, int]:
    if not path:
        return {}
    result: dict[str, int] = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if row.get("status") != "accepted":
                continue
            number = normalize_clause(row.get("number"))
            if number and row.get("pdf_page"):
                result[number] = int(row["pdf_page"])
    return result


def load_pdf_pages(path: Path | None) -> tuple[list[str], str | None]:
    if not path:
        return [], None
    try:
        import pymupdf
    except ImportError as error:
        raise RuntimeError(
            "Cần cài PyMuPDF để ánh xạ trang: python -m pip install pymupdf"
        ) from error

    pages: list[str] = []
    with pymupdf.open(path) as document:
        for page in document:
            pages.append(normalize_text(page.get_text("text")))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    return pages, digest


def root_key(entry: dict[str, Any]) -> str:
    if entry["section_type"] == "phan":
        return str(entry["section_key"])
    if entry["section_type"] == "phu_luc":
        return f"PHỤ LỤC {entry['section_key']}"
    return entry["section_label"]


def locate_section_starts(
    sections: list[dict[str, Any]],
    bookmark_pages: dict[str, int],
    pdf_pages: list[str],
) -> dict[str, int | None]:
    starts: dict[str, int | None] = {}
    for section in sections:
        sid = section_id(section)
        root = root_key(section)
        page = bookmark_pages.get(root)
        if page is None and pdf_pages:
            words = [
                word
                for word in normalize_text(section["section_label"]).split()
                if word not in {"sd1"}
            ]
            for size in (8, 6, 4):
                if len(words) < size:
                    continue
                snippets = {
                    " ".join(words[:size]),
                    " ".join(words[-size:]),
                }
                for snippet in snippets:
                    hits = [
                        index + 1
                        for index, page_text in enumerate(pdf_pages)
                        if snippet in page_text
                    ]
                    if len(hits) == 1:
                        page = hits[0]
                        break
                if page is not None:
                    break
        starts[sid] = page
    return starts


def section_ranges(
    sections: list[dict[str, Any]],
    starts: dict[str, int | None],
    page_count: int,
) -> dict[str, tuple[int, int] | None]:
    result: dict[str, tuple[int, int] | None] = {}
    for index, section in enumerate(sections):
        sid = section_id(section)
        start = starts.get(sid)
        if start is None:
            result[sid] = None
            continue
        following = [
            starts.get(section_id(item))
            for item in sections[index + 1 :]
            if starts.get(section_id(item)) is not None
        ]
        end = following[0] - 1 if following else page_count
        result[sid] = (start, end)
    return result


def candidate_snippets(text: str, clause: str | None) -> Iterable[str]:
    clean = strip_leading_clause(text, clause)
    words = normalize_text(clean).split()
    for size in (20, 16, 12):
        if len(words) < size:
            continue
        # Thử đầu câu và một cửa sổ lệch nhẹ để vượt qua lỗi font ở tiền tố.
        for offset in (0, 3, 6):
            if len(words) >= offset + size:
                yield " ".join(words[offset : offset + size])


def locate_unique_text_page(
    entry: dict[str, Any],
    clause: str | None,
    pages: list[str],
    page_range: tuple[int, int] | None,
) -> int | None:
    if not pages or not page_range:
        return None
    start, end = page_range
    for snippet in candidate_snippets(entry.get("text", ""), clause):
        hits = [
            page_number
            for page_number in range(start, end + 1)
            if snippet in pages[page_number - 1]
        ]
        if len(hits) == 1:
            return hits[0]
    return None


def build_parent_map(
    entries: list[dict[str, Any]],
    canonical: dict[str, str | None],
) -> dict[str, str | None]:
    clause_to_id: dict[tuple[str, str], str] = {}
    parents: dict[str, str | None] = {}
    most_recent: dict[str, str] = {}

    for entry in entries:
        sid = section_id(entry)
        clause = canonical[entry["id"]]
        parent_id = None
        if clause and STRUCTURED_CLAUSE_RE.fullmatch(clause):
            parts = clause.split(".")
            for size in range(len(parts) - 1, 0, -1):
                parent_clause = ".".join(parts[:size])
                parent_id = clause_to_id.get((sid, parent_clause))
                if parent_id:
                    break
        else:
            parent_id = most_recent.get(sid)

        parents[entry["id"]] = parent_id
        if clause:
            clause_to_id[(sid, clause)] = entry["id"]
            most_recent[sid] = entry["id"]
    return parents


def resolve_pages(
    entries: list[dict[str, Any]],
    canonical: dict[str, str | None],
    parents: dict[str, str | None],
    bookmark_pages: dict[str, int],
    pdf_pages: list[str],
    ranges: dict[str, tuple[int, int] | None],
) -> dict[str, PageMatch]:
    matches: dict[str, PageMatch] = {}
    by_id = {entry["id"]: entry for entry in entries}

    for entry in entries:
        entry_id = entry["id"]
        clause = canonical[entry_id]
        page_range = ranges.get(section_id(entry))

        if clause in bookmark_pages:
            matches[entry_id] = PageMatch(
                bookmark_pages[clause], "bookmark", "high"
            )
            continue

        text_page = locate_unique_text_page(
            entry,
            clause,
            pdf_pages,
            page_range,
        )
        if text_page:
            matches[entry_id] = PageMatch(text_page, "text", "medium")
            continue

        parent_id = parents[entry_id]
        parent_match = matches.get(parent_id) if parent_id else None
        if not clause and parent_match and parent_match.page:
            matches[entry_id] = PageMatch(
                parent_match.page,
                "parent",
                "low",
            )
            continue

        # Các dòng mở đầu của phần/phụ lục không có điều khoản.
        if not clause and parent_id is None and page_range:
            matches[entry_id] = PageMatch(
                page_range[0],
                "section",
                "medium",
            )
            continue

        matches[entry_id] = PageMatch(None, "unmapped", "none")

    # Không cho dòng con kế thừa trang từ một điều khoản không có trong PDF.
    for entry_id, match in list(matches.items()):
        if match.method != "parent":
            continue
        parent_id = parents[entry_id]
        if parent_id and matches[parent_id].page is None:
            matches[entry_id] = PageMatch(None, "unmapped", "none")

    # Bảo đảm mọi parent_id đều hợp lệ.
    for entry_id, parent_id in parents.items():
        if parent_id and parent_id not in by_id:
            raise ValueError(f"Parent không tồn tại: {entry_id} -> {parent_id}")
    return matches


def markdown_heading_level(clause: str | None) -> int:
    if not clause or not STRUCTURED_CLAUSE_RE.fullmatch(clause):
        return 2
    return min(6, clause.count(".") + 1)


def render_section_markdown(
    section: dict[str, Any],
    entries: list[dict[str, Any]],
    canonical: dict[str, str | None],
    parents: dict[str, str | None],
    matches: dict[str, PageMatch],
) -> str:
    lines = [
        f"# {section['section_label']}",
        "",
        "> Bản Markdown phục vụ tra cứu. Nội dung pháp lý phải được đối chiếu "
        "với văn bản chính thức khi sử dụng.",
        "",
    ]

    for entry in entries:
        entry_id = entry["id"]
        clause = canonical[entry_id]
        match = matches[entry_id]
        lines.append(f'<a id="{entry_id}"></a>')
        lines.append(
            f"<!-- parent: {parents[entry_id] or '-'}; "
            f"pdf_page: {match.page or '-'}; source: {match.method} -->"
        )

        if clause:
            title = strip_leading_clause(entry.get("text", ""), clause)
            if entry.get("is_table"):
                title = ""
            level = markdown_heading_level(clause)
            lines.append(f"{'#' * level} {clause} {title}".rstrip())
            if match.page:
                lines.append("")
                lines.append(f"_Nguồn đối chiếu: trang PDF {match.page}._")
            if entry.get("is_table") and entry.get("html"):
                lines.append("")
                lines.append(entry["html"].strip())
        elif entry.get("is_heading"):
            lines.append(f"## {entry.get('text', '').strip()}")
        elif entry.get("is_table") and entry.get("html"):
            lines.append(entry["html"].strip())
        else:
            lines.append(entry.get("text", "").strip())
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def write_json(path: Path, data: Any, *, pretty: bool = True) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if pretty:
        content = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    else:
        content = json.dumps(
            data,
            ensure_ascii=False,
            separators=(",", ":"),
        )
    path.write_text(content, encoding="utf-8")


def build_library(arguments: argparse.Namespace) -> dict[str, Any]:
    app_data = json.loads(arguments.app_data.read_text(encoding="utf-8"))
    entries = app_data["qcvn_data"]["entries"]
    if len(entries) != len({entry["id"] for entry in entries}):
        raise ValueError("ID trong app_data.json không duy nhất.")

    sections: list[dict[str, Any]] = []
    seen_sections: set[str] = set()
    for entry in entries:
        sid = section_id(entry)
        if sid not in seen_sections:
            seen_sections.add(sid)
            sections.append(entry)

    canonical: dict[str, str | None] = {}
    derived: dict[str, str | None] = {}
    for entry in entries:
        canonical[entry["id"]], derived[entry["id"]] = canonical_clause(entry)

    parents = build_parent_map(entries, canonical)
    bookmark_pages = load_bookmark_pages(arguments.bookmark_report)
    pdf_pages, pdf_hash = load_pdf_pages(arguments.pdf)
    starts = locate_section_starts(sections, bookmark_pages, pdf_pages)
    ranges = section_ranges(sections, starts, len(pdf_pages))
    matches = resolve_pages(
        entries,
        canonical,
        parents,
        bookmark_pages,
        pdf_pages,
        ranges,
    )

    docs_root = arguments.output_root / "docs" / "qcvn06"
    data_root = arguments.output_root / "data" / "qcvn06"
    docs_root.mkdir(parents=True, exist_ok=True)
    data_root.mkdir(parents=True, exist_ok=True)

    section_manifest: list[dict[str, Any]] = []
    mapping: dict[str, Any] = {}
    clause_index: dict[str, list[str]] = {}

    for order, section in enumerate(sections, start=1):
        sid = section_id(section)
        filename = section_slug(section, order)
        section_entries = [
            entry for entry in entries if section_id(entry) == sid
        ]
        markdown = render_section_markdown(
            section,
            section_entries,
            canonical,
            parents,
            matches,
        )
        (docs_root / filename).write_text(markdown, encoding="utf-8")

        mapped_count = sum(
            1 for entry in section_entries if matches[entry["id"]].page
        )
        page_range = ranges.get(sid)
        section_manifest.append(
            {
                "id": sid,
                "label": section["section_label"],
                "file": f"docs/qcvn06/{filename}",
                "entry_count": len(section_entries),
                "mapped_count": mapped_count,
                "start_page": page_range[0] if page_range else None,
                "end_page": page_range[1] if page_range else None,
            }
        )

        for entry in section_entries:
            entry_id = entry["id"]
            clause = canonical[entry_id]
            match = matches[entry_id]
            markdown_path = f"docs/qcvn06/{filename}#{entry_id}"
            mapping[entry_id] = {
                "canonical_clause": clause,
                "original_clause": entry.get("clause"),
                "section_id": sid,
                "parent_id": parents[entry_id],
                "page": match.page,
                "source_method": match.method,
                "confidence": match.confidence,
                "markdown": markdown_path,
                "text_sha256": hashlib.sha256(
                    entry.get("text", "").encode("utf-8")
                ).hexdigest(),
            }
            if clause:
                clause_index.setdefault(normalize_text(clause), []).append(
                    entry_id
                )

            if arguments.enrich_app_data:
                entry["canonical_clause"] = clause
                entry["derived_clause"] = derived[entry_id]
                entry["parent_id"] = parents[entry_id]
                entry["page"] = match.page
                entry["source_method"] = match.method
                entry["source_confidence"] = match.confidence
                entry["anchor"] = entry_id
                entry["markdown"] = markdown_path

    method_counts = Counter(match.method for match in matches.values())
    confidence_counts = Counter(match.confidence for match in matches.values())
    structured_unmapped = [
        {
            "id": entry["id"],
            "clause": canonical[entry["id"]],
            "text": entry.get("text", ""),
        }
        for entry in entries
        if canonical[entry["id"]]
        and STRUCTURED_CLAUSE_RE.fullmatch(canonical[entry["id"]] or "")
        and matches[entry["id"]].page is None
    ]

    manifest = {
        "schema_version": "1.0",
        "title": app_data["qcvn_data"]["meta"]["title"],
        "source_app_data": str(arguments.app_data.name),
        "source_app_data_sha256": hashlib.sha256(
            arguments.app_data.read_bytes()
        ).hexdigest(),
        "source_pdf": arguments.pdf.name if arguments.pdf else None,
        "source_pdf_sha256": pdf_hash,
        "pdf_page_count": len(pdf_pages) or None,
        "entry_count": len(entries),
        "mapped_count": sum(1 for match in matches.values() if match.page),
        "sections": section_manifest,
    }
    report = {
        "entry_count": len(entries),
        "section_count": len(sections),
        "method_counts": dict(sorted(method_counts.items())),
        "confidence_counts": dict(sorted(confidence_counts.items())),
        "structured_unmapped_count": len(structured_unmapped),
        "structured_unmapped": structured_unmapped,
        "known_clause_aliases": KNOWN_CLAUSE_ALIASES,
    }

    write_json(data_root / "manifest.json", manifest)
    write_json(data_root / "entry_map.json", mapping)
    write_json(data_root / "clause_index.json", clause_index)
    write_json(data_root / "build_report.json", report)

    readme_lines = [
        "# Thư viện QCVN 06:2022/BXD + Sửa đổi 1:2023",
        "",
        "Thư viện này được sinh từ `app_data.json` và đối chiếu số trang với "
        "PDF nguồn. Mỗi mục có ID ổn định, quan hệ cha-con và liên kết đến "
        "tệp Markdown tương ứng.",
        "",
        "## Chỉ mục",
        "",
        "| Phần | Entries | Đã map trang | Markdown |",
        "|---|---:|---:|---|",
    ]
    for item in section_manifest:
        readme_lines.append(
            f"| {item['label']} | {item['entry_count']} | "
            f"{item['mapped_count']} | "
            f"[Mở](./{Path(item['file']).name}) |"
        )
    readme_lines.extend(
        [
            "",
            "## Cách truy xuất",
            "",
            "- Theo ID: tra `data/qcvn06/entry_map.json`.",
            "- Theo điều khoản: chuẩn hóa số điều khoản rồi tra "
            "`data/qcvn06/clause_index.json`.",
            "- Theo nội dung: dùng `app_data.json` hoặc các tệp Markdown.",
            "- `page` là số trang vật lý của PDF nguồn; `null` nghĩa là chưa "
            "đối chiếu chắc chắn và không được tự suy đoán.",
            "",
            "Nội dung tra cứu chỉ phục vụ tham khảo; khi áp dụng phải đối "
            "chiếu văn bản pháp lý chính thức.",
            "",
        ]
    )
    (docs_root / "README.md").write_text(
        "\n".join(readme_lines),
        encoding="utf-8",
    )

    if arguments.enrich_app_data:
        app_data["qcvn_data"]["meta"]["mapping_schema_version"] = "1.0"
        app_data["qcvn_data"]["meta"]["mapped_entries"] = manifest[
            "mapped_count"
        ]
        write_json(arguments.app_data, app_data, pretty=False)

    return report


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Sinh Markdown và mapping cho dữ liệu QCVN 06.",
    )
    parser.add_argument(
        "--app-data",
        type=Path,
        default=Path("app_data.json"),
    )
    parser.add_argument("--pdf", type=Path)
    parser.add_argument("--bookmark-report", type=Path)
    parser.add_argument(
        "--output-root",
        type=Path,
        default=Path("."),
    )
    parser.add_argument(
        "--enrich-app-data",
        action="store_true",
        help="Ghi metadata mapping trở lại từng entry trong app_data.json.",
    )
    return parser


def main() -> int:
    arguments = build_parser().parse_args()
    report = build_library(arguments)
    print(
        "Hoàn tất:",
        report["entry_count"],
        "entries;",
        report["structured_unmapped_count"],
        "điều khoản chưa map chắc chắn.",
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
