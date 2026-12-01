"""Rule text for warband templates, cleaned (William: rule text only for now): the page's hard line wraps joined,
breaks as paragraphs, links as their words only (the review, 5 Nov 2026: L8, "see Beastmen Raiders", the URL
dropped), errata and FAQ markers (✏️, ❓) dropped, and a table (HTML or markdown) as lines of cells. Every rule the import cleans reads
it: the templates' rules, the shared specials' wordings and the serious injuries' text."""

import re

from catalogue_import.text import Table, clean_text

_MARKER_TOOLTIP = re.compile(r"<Tooltip\b[^>]*>\s*[❓✏️️\s]*</Tooltip>", re.I)
_SUP = re.compile(r"</?sup\b[^>]*>", re.I)
_LINK = re.compile(r"<a\b[^>]*\bhref=[\"']?([^\"' >]+)[\"']?[^>]*>(.*?)</a>", re.S | re.I)
_MARKERS = re.compile(r"[❓✏️️]")
_WRAP = re.compile(r"(?<!\n)\n(?!\n)")  # a single line break: the source's hard wrap inside a paragraph
# a markdown table: a header row, a separator row ("| --- | :---: |") and its rows, a line each
_PIPE_TABLE = re.compile(r"^[ \t]*\|.*\|[ \t]*\n[ \t]*\|[ \t:|-]*-[ \t:|-]*\|[ \t]*(?:\n[ \t]*\|.*\|[ \t]*)*", re.M)


def _link(match: re.Match[str]) -> str:
    return match.group(2)  # the link's words, wherever it points ("/docs/...", "https://...", "#amazon-rituals")


def _table_lines(table: Table) -> str:
    rows = [table["columns"], *table["rows"]] if table["columns"] else table["rows"]
    return "\n".join(" | ".join(str(cell) for cell in row) for row in rows if row)


def _cells(row: str) -> list[str]:
    return [cell.strip() for cell in row.strip().strip("|").split("|")]


def _html_table(match: re.Match[str]) -> str:
    """A markdown table as the HTML table `clean_text` lifts, so its rows stay lines rather than joining into one
    with the paragraph's hard wraps (the data check, 30 Nov 2026: the Forest Goblins' Animosity and the Merchant
    Caravans' Trade read "| D6 | Gold coins | | --- | ...")."""
    header, _separator, *rows = match.group(0).strip().split("\n")
    cells = "".join(f"<th>{cell}</th>" for cell in _cells(header))
    body = "".join("<tr>" + "".join(f"<td>{cell}</td>" for cell in _cells(row)) + "</tr>" for row in rows)
    return f"<table><tr>{cells}</tr>{body}</table>"


def clean_rule(snippet: str | None) -> str:
    """A rule's text as plain paragraphs."""
    if not snippet:
        return ""
    text = snippet.replace("\r", "")
    text = _MARKER_TOOLTIP.sub("", text)
    text = _SUP.sub("", text)
    text = _LINK.sub(_link, text)
    text = _PIPE_TABLE.sub(_html_table, text)
    text = _WRAP.sub(" ", text)
    cleaned, tables = clean_text(text)
    for number, table in enumerate(tables, start=1):
        cleaned = cleaned.replace(f"{{{{table:{number}}}}}", _table_lines(table))
    cleaned = _MARKERS.sub("", cleaned)
    lines = [" ".join(line.split()) for line in cleaned.split("\n")]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def clean_title(snippet: str | None) -> str:
    """A rule's name: plain text, without the colon some names end with ("Natives:")."""
    return clean_rule(snippet).rstrip(":").strip()
