"""Tiny shared RSS 2.0 reader for mission feeds."""
import xml.etree.ElementTree as ET


def items(xml_text: str) -> list[dict]:
    root = ET.fromstring(xml_text)
    out = []
    for it in root.iter("item"):
        g = lambda tag: (it.findtext(tag) or "").strip()
        out.append({
            "title": g("title"), "link": g("link"), "guid": g("guid") or g("link"),
            "description": g("description"), "pubDate": g("pubDate"),
            "categories": [c.text.strip() for c in it.findall("category") if c.text],
        })
    return out
