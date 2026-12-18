#!/usr/bin/env python3
"""Atualiza apenas textos novos ou alterados do site; jamais trunca um texto."""
import argparse
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from site_data import ROOT, load_site, validate, no_duplicates

LOCALES = ROOT / "locales"
MYMEMORY_URL = "https://api.mymemory.translated.net/get"
TARGETS = ("en", "es")

def chunks(text, limit=450):
    """Divide em fronteiras de palavras, respeitando os bytes UTF-8 da API.
    Palavras excepcionalmente longas também são divididas sem perder caracteres.
    """
    rest = text
    while len(rest.encode("utf-8")) > limit:
        n = 1
        while n < len(rest) and len(rest[:n+1].encode("utf-8")) <= limit:
            n += 1
        space = rest.rfind(" ", 0, n+1)
        if space > n // 2:
            n = space
        yield rest[:n]
        rest = rest[n:].lstrip(" ")
    if rest:
        yield rest

def request_translation(text, target):
    query = urllib.parse.urlencode({"q": text, "langpair": f"pt|{target}"})
    try:
        request = urllib.request.Request(f"{MYMEMORY_URL}?{query}", headers={"User-Agent": "LidiaBelas-Site/1.0"})
        with urllib.request.urlopen(request, timeout=15) as response:
            data = json.loads(response.read(65536).decode("utf-8"))
        if data.get("responseStatus") not in (200, "200"):
            return None
        result = data.get("responseData", {}).get("translatedText")
        if not isinstance(result, str) or not result.strip() or len(result) > 10000:
            return None
        result = html.unescape(result.strip())
        if re.search(r"MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT LANGUAGES", result, re.I):
            return None
        return result
    except Exception as exc:
        print(f"MyMemory indisponível: {type(exc).__name__}", file=sys.stderr)
        return None
    finally:
        time.sleep(1)

def translate(text, target):
    if not text.strip() or re.fullmatch(r"[\s\d\W]+", text):
        return text
    results = []
    for part in chunks(text):
        translated = request_translation(part, target)
        if translated is None:
            return None
        results.append(translated)
    return " ".join(results)

def load_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=no_duplicates)
    except FileNotFoundError:
        return {}

def write_json(path, value):
    rendered = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    if not path.exists() or path.read_text(encoding="utf-8") != rendered:
        temp = path.with_suffix(".tmp")
        temp.write_text(rendered, encoding="utf-8")
        temp.replace(path)

def update(source, target, old, lang, translator=translate, force=False):
    result, state, pending = {}, {}, []
    for key, original in source.items():
        existing = target.get(key)
        previous = old.get(key, {})
        manual = isinstance(existing, str) and bool(existing.strip()) and previous.get("translation") != existing
        same = isinstance(existing, str) and (existing == "" and original == "" or bool(existing.strip())) and previous.get("source") == original
        if not original.strip():
            value = original
        elif not force and (manual or same):
            value = existing
        else:
            value = translator(original, lang)
        if value is not None:
            result[key] = value
            state[key] = {"source": original, "translation": value}
        else:
            # Mantém os valores antigos no arquivo, sem os marcar como atuais.
            # O site exibe a nova versão em português até a próxima tentativa.
            if isinstance(existing, str):
                result[key] = existing
                if isinstance(previous, dict) and previous.get("translation") == existing:
                    state[key] = previous
            pending.append(key)
    return result, state, pending

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="Retraduz inclusive traduções manuais")
    parser.add_argument("--dry-run", action="store_true", help="Simula sem consultar API ou gravar")
    args = parser.parse_args()
    source = validate(load_site())
    states = load_json(LOCALES / "translation-state.json")
    if not isinstance(states, dict):
        raise ValueError("Estado de traduções inválido")
    if not args.dry_run:
        write_json(LOCALES / "pt.json", source)
    pending_total = 0
    for lang in TARGETS:
        path = LOCALES / f"{lang}.json"
        old = states.get(lang, {})
        translator = (lambda _text, _lang: None) if args.dry_run else translate
        values, state, pending = update(source, load_json(path), old, lang, translator, args.force)
        print(f"{lang.upper()}: {len(source) - len(pending)} atuais; {len(pending)} pendentes")
        pending_total += len(pending)
        if not args.dry_run:
            write_json(path, values)
            states[lang] = state
    if not args.dry_run:
        write_json(LOCALES / "translation-state.json", states)
    if pending_total:
        print("Atenção: traduções pendentes aparecem em português; a execução posterior pode tentar novamente.")

if __name__ == "__main__":
    main()
