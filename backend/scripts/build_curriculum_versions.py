"""Build database/seed/catalog_versions.json from Kurikulum 2025 (+rev).xlsx.

Workbook is confidential and gitignored; this script only writes the sanitized
curriculum structure used by seed_full_catalog.py.
"""

from __future__ import annotations

import json
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

import openpyxl

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_WORKBOOK = REPO_ROOT / "Kurikulum 2025 (+rev).xlsx"
OUTPUT_PATH = REPO_ROOT / "database" / "seed" / "catalog_versions.json"

PROGRAM_NAMES = {
    "TSD": "Teknologi Sains Data",
    "RN": "Rekayasa Nanoteknologi",
    "TRKB": "Teknik Robotika dan Kecerdasan Buatan",
    "TI": "Teknik Industri",
    "TE": "Teknik Elektro",
}

SHEET_SPECS = {
    "TSD_2024": ("TSD (2021)", "pdb", 10, 11, 12, 17),
    "RN_2024": ("RN (2021)", "pdb", 9, 10, 11, 14),
    "TI_2024": ("TI (2021)", "pdb", 10, 11, 12, 17),
    "TRKB_2024": ("TRKB 2021", "pdb", 9, 10, 11, 15),
    "TE_2025": ("TE (struktur)", "te_struktur", None, None, None, None),
    "TSD_2025": ("TSD (2025)", "modern", None, None, None, None),
    "RN_2025": ("RN (2025)", "modern", None, None, None, None),
    "TI_2025": ("TI (2025)", "modern", None, None, None, None),
    "TRKB_2025": ("TRKB (2025)", "modern", None, None, None, None),
    "TSD_2026": ("TSD (2026)", "modern", None, None, None, None),
    "RN_2026": ("RN (2026)", "modern", None, None, None, None),
    "TI_2026": ("TI (2026)", "modern", None, None, None, None),
    "TRKB_2026": ("TRKB (2026)", "modern", None, None, None, None),
    "TE_2026": ("TE (2026)", "modern", None, None, None, None),
}

CURRICULUM_SPECS = [
    # key, program, year, name, minimum_graduation_credits, admission_from, admission_to
    ("TSD_2024", "TSD", 2024, "Kurikulum 2021 Kondisi PDB 1 Tahun Teknologi Sains Data", 144, 2024, 2024),
    ("RN_2024", "RN", 2024, "Kurikulum 2021 Kondisi PDB 1 Tahun Rekayasa Nanoteknologi", 144, 2024, 2024),
    ("TI_2024", "TI", 2024, "Kurikulum 2021 Kondisi PDB 1 Tahun Teknik Industri", 144, 2024, 2024),
    ("TRKB_2024", "TRKB", 2024, "Kurikulum 2021 Kondisi PDB 1 Tahun Teknik Robotika dan Kecerdasan Buatan", 144, 2024, 2024),
    ("TE_2025", "TE", 2025, "Kurikulum 2025 Teknik Elektro (Revisi Struktur PDB 2 Semester)", 144, 2025, 2025),
    ("TSD_2025", "TSD", 2025, "Kurikulum 2025 Teknologi Sains Data", 144, 2025, 2025),
    ("RN_2025", "RN", 2025, "Kurikulum 2025 Rekayasa Nanoteknologi", 144, 2025, 2025),
    ("TI_2025", "TI", 2025, "Kurikulum 2025 Teknik Industri", 147, 2025, 2025),
    ("TRKB_2025", "TRKB", 2025, "Kurikulum 2025 Teknik Robotika dan Kecerdasan Buatan", 145, 2025, 2025),
    ("TSD_2026", "TSD", 2026, "Kurikulum 2026 Teknologi Sains Data (Revisi Kurikulum 2025)", 144, 2026, None),
    ("RN_2026", "RN", 2026, "Kurikulum 2026 Rekayasa Nanoteknologi (Revisi Kurikulum 2025)", 144, 2026, None),
    ("TI_2026", "TI", 2026, "Kurikulum 2026 Teknik Industri (Revisi Kurikulum 2025)", 145, 2026, None),
    ("TRKB_2026", "TRKB", 2026, "Kurikulum 2026 Teknik Robotika dan Kecerdasan Buatan (Revisi Kurikulum 2025)", 145, 2026, None),
    ("TE_2026", "TE", 2026, "Kurikulum 2026 Teknik Elektro (Revisi Kurikulum 2025)", 144, 2026, None),
]

PROVISIONAL_CODES = {
    ("TI_2025", "Matematika III"): "FTM25605018",
    ("TI_2025", "Statistika III"): "FTM25605019",
    ("TI_2025", "Simulasi Sistem"): "FTM25605033",
    ("TI_2025", "Metodologi Penelitian"): "FTM25605035",
    ("TI_2025", "Pemodelan Sistem"): "FTM25605037",
    ("TI_2025", "Praktik Kerja Lapangan"): "FTM25605040",
    ("TI_2025", "Agama II"): "FTM99905002",
    ("TI_2025", "Manufaktur Ramping"): "FTM25605306",
    ("TRKB_2025", "Kewirausahaan"): "FTM99902016",
    ("TE_2025", "Matematika Diskrit"): "FTM99904001",
    ("TE_2025", "Praktikum Pemrograman Komputer"): "FTM99904002",
    ("TE_2026", "Matematika Diskrit"): "FTM99904001",
    ("TE_2026", "Praktikum Pemrograman Komputer"): "FTM99904002",
}


class SheetGrid:
    def __init__(self, ws):
        self.ws = ws
        self.merged: dict[tuple[int, int], Any] = {}
        for merged in ws.merged_cells.ranges:
            value = ws.cell(merged.min_row, merged.min_col).value
            for row in range(merged.min_row, merged.max_row + 1):
                for col in range(merged.min_col, merged.max_col + 1):
                    self.merged[(row, col)] = value

    def raw(self, row: int, col: int):
        value = self.ws.cell(row, col).value
        return self.merged.get((row, col)) if value is None else value

    def text(self, row: int, col: int) -> str:
        value = self.raw(row, col)
        return "" if value is None else str(value).replace("\u00a0", " ").strip()

    def number(self, row: int, col: int):
        value = self.raw(row, col)
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            match = re.search(r"-?\d+(?:\.\d+)?", value)
            if match:
                return float(match.group())
        return None


def clean_name(raw: str, *, strip_sks_suffix: bool = False) -> tuple[str, list[str]]:
    parts = [
        re.sub(r"\s+", " ", part).strip()
        for part in re.split(r"[\r\n]+", raw or "")
        if part and part.strip()
    ]
    if not parts:
        return "", []
    name = parts[0]
    if strip_sks_suffix:
        name = re.sub(r"\s*\(\s*\d+\s*sks\s*\)\s*$", "", name, flags=re.I).strip()
    aliases = []
    for alias in parts[1:]:
        if strip_sks_suffix:
            alias = re.sub(r"\s*\(\s*\d+\s*sks\s*\)\s*$", "", alias, flags=re.I).strip()
        if alias and alias != name and alias not in aliases:
            aliases.append(alias)
    return name, aliases


def clean_code(raw: str) -> str:
    return re.sub(r"\s+", "", raw or "")


def is_number_text(text: str) -> bool:
    return bool(re.match(r"^\d+(?:\.0)?$", text.strip()))


def is_placeholder_name(name: str) -> bool:
    return bool(
        re.match(
            r"^(mata kuliah pilihan|mk pilihan|mata kuliah wajib konsentrasi|mata kuliah konsentrasi)\b",
            name.strip(),
            re.I,
        )
    )


def parse_modern(ws, grid: SheetGrid) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []

    def add_record(row: int, anchor_col: int, semester, block, concentration):
        raw_name = grid.text(row, anchor_col + 2)
        if not raw_name:
            return
        name, aliases = clean_name(raw_name)
        if not name or is_placeholder_name(name):
            return
        code = clean_code(grid.text(row, anchor_col + 1).split()[0] if grid.text(row, anchor_col + 1) else "")
        credits = grid.number(row, anchor_col + 3)
        if credits is None:
            credits = 0
        slot_no = grid.text(row, anchor_col)
        records.append(
            {
                "code": code,
                "name": name,
                "aliases": aliases,
                "credits": int(round(credits)),
                "semester": semester,
                "block": block,
                "concentration": concentration,
                "slot_no": slot_no if is_number_text(slot_no) else None,
            }
        )

    for anchor in (1, 6):
        semester = None
        for row in range(1, ws.max_row + 1):
            head = grid.text(row, anchor)
            match = re.match(r"^SEMESTER\s+(\d+)\s*$", head, re.I)
            if match:
                semester = int(match.group(1))
                continue
            name = grid.text(row, anchor + 2)
            if name.startswith("Jumlah"):
                semester = None
                continue
            if semester is None:
                continue
            if name.lower() in ("nama mata kuliah", "no", "sks") or name.startswith("Jumlah"):
                continue
            add_record(row, anchor, semester, "wajib", None)

    block = "pilihan"
    concentration = None
    for row in range(1, ws.max_row + 1):
        key = grid.text(row, 11)
        if key.upper().startswith("KOMPOSISI"):
            break
        name_cell = grid.text(row, 13)
        code_cell = grid.text(row, 12)
        key_low = key.lower()
        if key and not is_number_text(key) and key_low not in ("no", "kode mata kuliah", "nama mata kuliah", "sks"):
            if key_low.startswith("wajib konsentrasi"):
                block = "wajib_konsentrasi"
                concentration = re.sub(r"(?i)^wajib konsentrasi\s*", "", key).strip() or None
                continue
            if key_low.startswith("mata kuliah pilihan"):
                block = "pilihan"
                rest = key.split(":", 1)[1].strip() if ":" in key else re.sub(r"(?i)^mata kuliah pilihan\s*", "", key).strip()
                concentration = rest or None
                continue
        if not name_cell:
            continue
        if name_cell.startswith("Jumlah") or name_cell.lower() in ("nama mata kuliah", "no", "sks"):
            continue
        add_record(row, 11, 6 if block == "wajib_konsentrasi" else None, block, concentration)
    return records


def parse_te_struktur(ws, grid: SheetGrid) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    semester = None
    block = "wajib"
    concentration = None
    in_bank = False

    for row in range(6, ws.max_row + 1):
        b = grid.text(row, 2)
        c = grid.text(row, 3)
        d = grid.text(row, 4)
        sks = grid.number(row, 9)
        low_b = b.lower()
        match = re.match(r"^semester\s+(\d+)", low_b)
        if match:
            semester = int(match.group(1))
            block = "wajib"
            concentration = None
            in_bank = False
            continue
        if low_b.startswith("wajib konsentrasi"):
            block = "wajib_konsentrasi"
            concentration = None
            continue
        if low_b == "mata kuliah pilihan":
            block = "pilihan"
            semester = None
            concentration = None
            in_bank = True
            continue
        if low_b in ("teknik sistem tenaga", "sistem pengaturan", "umum") and not is_number_text(b):
            concentration = b
            continue
        if low_b in ("wajib", "pilihan"):
            block = "pilihan" if low_b == "pilihan" else "wajib"
            continue
        if not d:
            continue
        if d.lower().startswith(("jumlah", "total")) or re.match(r"^(mata kuliah pilihan|wajib konsentrasi)\b", d, re.I):
            continue
        if not is_number_text(b) and not c:
            continue
        name, aliases = clean_name(d)
        if not name or is_placeholder_name(name):
            continue
        code = clean_code(c)
        slot_no = b if is_number_text(b) else None
        records.append(
            {
                "code": code,
                "name": name,
                "aliases": aliases,
                "credits": int(round(sks or 0)),
                "semester": None if in_bank else semester,
                "block": block,
                "concentration": concentration,
                "slot_no": slot_no,
            }
        )
    return records


def parse_pdb(ws, grid: SheetGrid, anchor: int, code_col: int, name_col: int, total_col: int) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    semester = None
    block = "wajib"
    concentration = None
    in_bank = False

    for row in range(1, ws.max_row + 1):
        anchor_text = grid.text(row, anchor)
        match = re.match(r"^SEMESTER\s+(\d+)", anchor_text, re.I)
        if match:
            semester = int(match.group(1))
            block = "wajib"
            concentration = None
            in_bank = False
            continue
        low_anchor = anchor_text.lower()
        if low_anchor == "wajib":
            block = "wajib"
            continue
        if low_anchor == "pilihan":
            block = "pilihan"
            continue
        if low_anchor.startswith("pilihan konsentrasi"):
            block = "pilihan"
            semester = None
            concentration = None
            in_bank = True
            continue
        if low_anchor.startswith(("jumlah", "sub-jumlah", "sub jumlah", "total")):
            continue
        if in_bank and anchor_text and not is_number_text(anchor_text):
            if not grid.text(row, code_col):
                concentration = anchor_text
            continue

        name_raw = grid.text(row, name_col)
        code_raw = grid.text(row, code_col)
        if not name_raw:
            if in_bank and anchor_text and not is_number_text(anchor_text) and not code_raw:
                concentration = anchor_text
            continue
        low_name = name_raw.lower()
        if low_name in ("nama", "nama mata kuliah", "mata kuliah", "kode", "kode mata kuliah"):
            continue
        if re.match(r"^(sub[\s-]*jumlah|jumlah|total|no)\b", low_name):
            continue
        if re.match(r"^(mk pilihan|mata kuliah pilihan)\b", low_name):
            continue
        if not is_number_text(anchor_text) and not in_bank:
            if anchor_text and not code_raw:
                continue
        if semester is None and not in_bank:
            continue

        name, aliases = clean_name(name_raw, strip_sks_suffix=True)
        if not name:
            continue
        credits = grid.number(row, total_col) or 0
        code = clean_code(code_raw.split()[0] if code_raw else "")
        records.append(
            {
                "code": code,
                "name": name,
                "aliases": aliases,
                "credits": int(round(credits)),
                "semester": None if in_bank else semester,
                "block": block,
                "concentration": concentration if in_bank else None,
                "slot_no": anchor_text if is_number_text(anchor_text) else None,
            }
        )
    return records


def apply_provisional_codes(curriculum_key: str, records: list[dict[str, Any]]) -> None:
    for record in records:
        if not record["code"]:
            replacement = PROVISIONAL_CODES.get((curriculum_key, record["name"]))
            if replacement:
                record["code"] = replacement
                record["code_provisional"] = True
            else:
                raise ValueError(f"Kode kosong belum dipetakan: {curriculum_key} {record['name']}")


def validate_records(curriculum_key: str, records: list[dict[str, Any]]) -> None:
    codes = [record["code"] for record in records]
    duplicates = {code: count for code, count in Counter(codes).items() if count > 1}
    if duplicates:
        raise ValueError(f"Kode duplikat di {curriculum_key}: {duplicates}")
    for record in records:
        if not record["code"]:
            raise ValueError(f"Kode kosong di {curriculum_key}: {record['name']}")
        if not record["name"]:
            raise ValueError(f"Nama kosong di {curriculum_key}: {record['code']}")
        if record["credits"] <= 0:
            raise ValueError(f"SKS tidak valid di {curriculum_key}: {record['code']}")
        if record["semester"] not in (None, 1, 2, 3, 4, 5, 6, 7, 8):
            raise ValueError(f"Semester tidak valid di {curriculum_key}: {record['code']}")


def build_data(workbook_path: Path) -> dict[str, Any]:
    workbook = openpyxl.load_workbook(workbook_path, data_only=True)
    parsed: dict[str, list[dict[str, Any]]] = {}
    for key, (sheet_name, mode, anchor, code_col, name_col, total_col) in SHEET_SPECS.items():
        ws = workbook[sheet_name]
        grid = SheetGrid(ws)
        if mode == "modern":
            records = parse_modern(ws, grid)
        elif mode == "te_struktur":
            records = parse_te_struktur(ws, grid)
        else:
            records = parse_pdb(ws, grid, anchor, code_col, name_col, total_col)
        apply_provisional_codes(key, records)
        validate_records(key, records)
        parsed[key] = records

    curricula = []
    for key, program, year, name, min_credits, admission_from, admission_to in CURRICULUM_SPECS:
        curricula.append(
            {
                "program": program,
                "curriculum_year": year,
                "curriculum_name": name,
                "minimum_graduation_credits": min_credits,
                "standard_duration_semesters": 8,
                "admission_year_from": admission_from,
                "admission_year_to": admission_to,
                "source_sheet": SHEET_SPECS[key][0],
                "courses": parsed[key],
            }
        )

    cohort_rules = []
    pdb_programs = {"TSD", "RN", "TI", "TRKB"}
    for program in PROGRAM_NAMES:
        rules = [(2000, 2023 if program in pdb_programs else 2024, 2021)]
        if program in pdb_programs:
            rules.append((2024, 2024, 2024))
        rules.append((2025, 2025, 2025))
        rules.append((2026, None, 2026))
        for year_from, year_to, curriculum_year in rules:
            cohort_rules.append(
                {
                    "program": program,
                    "curriculum_year": curriculum_year,
                    "admission_year_from": year_from,
                    "admission_year_to": year_to,
                }
            )

    return {
        "source": "Kurikulum 2025 (+rev).xlsx",
        "source_note": "Struktur kurikulum hasil olah; workbook mentah tidak di-commit.",
        "program_names": PROGRAM_NAMES,
        "curricula": curricula,
        "cohort_rules": cohort_rules,
    }


def main() -> None:
    workbook_path = Path(os.environ.get("KURIKULUM_XLSX", str(DEFAULT_WORKBOOK)))
    if not workbook_path.is_file():
        raise SystemExit(f"[ERROR] Workbook tidak ditemukan: {workbook_path}")
    data = build_data(workbook_path)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total_courses = sum(len(item["courses"]) for item in data["curricula"])
    print(f"[OK] {OUTPUT_PATH.relative_to(REPO_ROOT)}: {len(data['curricula'])} kurikulum, {total_courses} baris MK")


if __name__ == "__main__":
    main()
