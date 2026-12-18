"""Valida e extrai os textos em português de data/site.json."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,79}$")
IMAGE = re.compile(r"^images/(profile|about|records|institutions)/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(jpg|jpeg|png|webp)$", re.I)

def no_duplicates(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError(f"Chave duplicada: {k}")
        result[k] = v
    return result

def load_site(root=ROOT):
    return json.loads((root / "data/site.json").read_text(encoding="utf-8"), object_pairs_hook=no_duplicates)

def text(value, label, required=False):
    if not isinstance(value, str) or (required and not value.strip()) or len(value) > 20000:
        raise ValueError(f"{label}: preencha com texto válido (até 20.000 caracteres)")

def items(seq, label):
    if not isinstance(seq, list):
        raise ValueError(f"{label}: deve ser uma lista")
    seen = set()
    for item in seq:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not ID.fullmatch(item["id"]):
            raise ValueError(f"{label}: cada item precisa de um ID único em letras minúsculas, números ou hífen")
        if item["id"] in seen:
            raise ValueError(f"{label}: ID repetido {item['id']}")
        seen.add(item["id"])
    return seq

def image(path, label, root=ROOT, optional=False):
    if optional and not path:
        return
    if not isinstance(path, str) or not IMAGE.fullmatch(path) or not (root / path).is_file():
        raise ValueError(f"{label}: imagem inexistente ou caminho inválido ({path})")

def link(value, label):
    text(value, label)
    if value:
        u = urlsplit(value)
        if u.scheme not in ("https", "http") or not u.hostname or u.username or u.password:
            raise ValueError(f"{label}: use apenas link HTTP/HTTPS válido")

def extract(site):
    out = dict(site["texts"])
    for k, v in out.items():
        text(v, k)
    def add(key, value):
        if key in out:
            raise ValueError(f"Chave de texto duplicada: {key}")
        text(value, key)
        out[key] = value
    def add_list(prefix, seq):
        for item in items(seq, prefix):
            add(prefix + item["id"], item["text"])
    add_list("about.", site["about"]["paragraphs"])
    config = site["config"]
    content = site["content"]
    add_list("research.keywords.", config["researchAgenda"]["keywords"])
    for group in ("trajectory", "projects"):
        for row in items(content[group], group):
            for k in ("title", "desc"):
                add(f"{group}.{row['id']}.{k}", row[k])
            if group == "projects":
                add_list(f"projects.{row['id']}.tags.", row.get("tags", []))
    for row in items(content.get("extension", []), "extension"):
        prefix = f"extension.{row['id']}."
        for field in ("title", "role", "period", "desc"):
            add(prefix + field, row[field])
        for initiative in items(row.get("initiatives", []), prefix + "initiatives"):
            for field in ("title", "period", "desc"):
                add(prefix + f"initiatives.{initiative['id']}.{field}", initiative[field])
    add_list("methods.list.", content["methods"])
    add_list("tools.list.", content["tools"])
    for row in items(site["records"], "records"):
        for field in ("title", "context", "caption", "alt"):
            add(f"records.{row['id']}.{field}", row[field])
    for row in items(config["affiliations"], "affiliations"):
        for field in ("role", "lab", "period"):
            add(f"affiliations.{row['id']}.{field}", row[field])
    for row in items(content["publications"], "publications"):
        add(f"publications.{row['id']}.title", row["title"])
        add(f"publications.{row['id']}.venue", row.get("venue", ""))
    return out

def validate(site, root=ROOT):
    texts = extract(site)
    cfg, content = site["config"], site["content"]
    text(cfg["name"], "Nome", True)
    text(cfg["email"], "E-mail")
    for field in ("lattes", "orcid", "github"):
        link(cfg.get(field, ""), field)
    image(cfg.get("photo", ""), "Foto de perfil", root, optional=True)
    for path in cfg["aboutPhotos"]:
        image(path, "Foto do Sobre", root)
    for row in cfg["affiliations"]:
        image(row.get("logo", ""), "Logo institucional", root, optional=True)
        link(row.get("url", ""), "Link institucional")
    for row in site["records"]:
        image(row["image"], "Registro", root)
        text(row["alt"], "Descrição alternativa da foto", True)
        link(row.get("link", ""), "Link do registro")
    for row in content.get("extension", []):
        text(row["title"], "Organização de extensão/representação", True)
        text(row["role"], "Função", True)
        text(row["period"], "Período", True)
        text(row["desc"], "Descrição", True)
        logo = row.get("logo", "")
        if logo and (not isinstance(logo, str) or not logo.startswith("images/institutions/")):
            raise ValueError("Logo de extensão: use images/institutions/")
        image(logo, "Logo de extensão", root, optional=True)
        link(row.get("url", ""), "Link de extensão")
        for initiative in row.get("initiatives", []):
            text(initiative["title"], "Iniciativa de extensão", True)
            text(initiative["period"], "Período/situação", True)
            text(initiative["desc"], "Descrição da iniciativa", True)
    for row in content["publications"]:
        link(row.get("url", ""), "Link da publicação")
    assert cfg["languages"]["default"] == "pt", "O idioma-fonte deve permanecer pt"
    assert set(cfg["languages"]["active"]) <= {"pt", "en", "es"} and "pt" in cfg["languages"]["active"], "Idiomas válidos: pt, en, es"
    return texts

if __name__ == "__main__":
    source = validate(load_site())
    print(f"Site válido: {len(source)} campos de texto")
