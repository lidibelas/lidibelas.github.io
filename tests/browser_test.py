"""Testes reais de navegador, sem escrever no GitHub nem consultar tradução externa."""
import copy
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}"
site=json.loads((ROOT/"data/site.json").read_text())
def open_site(page,lang):
    page.goto(url+"/?lang="+lang)
    page.locator(f"html[lang={'pt-BR' if lang=='pt' else lang}]").wait_for(state="attached")
    page.locator(f"#lang-switcher button[data-lang={lang}][aria-pressed=true]").wait_for(state="attached", timeout=10000)
    page.locator("#nav-menu a[href='#about']").wait_for(state="attached", timeout=10000)
    for image in page.locator(".record-img").all():
        image.scroll_into_view_if_needed(timeout=10000)
        box=image.bounding_box()
        assert box and box["height"]>0, "A imagem não reservou altura"
        image.evaluate("(img) => img.decode()")
def expected_text(lang,key):
    source=site["texts"][key]
    if lang=="pt": return source
    state=json.loads((ROOT/"locales/translation-state.json").read_text())
    target=json.loads((ROOT/f"locales/{lang}.json").read_text())
    return (target.get(key) or source) if state.get(lang,{}).get(key,{}).get("source")==source else source
def expected_sections(data):
    content=data["content"]
    visible=["about","research"]
    for name in ("trajectory","extension","records","projects","publications","methods","contact"):
        if name=="records": present=bool(data["records"])
        elif name=="methods": present=bool(content["methods"] or content["tools"])
        elif name=="contact": present=bool(data["config"]["email"])
        else: present=bool(content.get(name,[]))
        if present: visible.append(name)
    return visible
def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Transbordamento horizontal"
def dimensions(page,selector):
    cards=page.locator(selector).all()
    if not cards: return
    b=[card.bounding_box() for card in cards]
    assert all(x and x['width']>0 and x['height']>0 for x in b)
    assert all(abs(x['width']-b[0]['width'])<2 and abs(x['height']-b[0]['height'])<2 for x in b), (selector,b)

try:
    with sync_playwright() as pw:
        chromium=pw.chromium.launch(channel="chrome",headless=True)
        for width in [1366,390,320]:
            page=chromium.new_page(viewport={"width":width,"height":850},reduced_motion="reduce")
            page.route("https://fonts.googleapis.com/**",lambda r:r.fulfill(status=200,body="",content_type="text/css"))
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            for lang in site["config"]["languages"]["active"]:
                open_site(page,lang)
                sections=expected_sections(site)
                assert page.locator("#nav-menu a").evaluate_all("(links)=>links.map(a=>a.getAttribute('href'))")==["#"+name for name in sections]
                for name in ("trajectory","extension","records","projects","publications","methods","contact"):
                    assert page.locator("#"+name).is_visible()==(name in sections)
                assert page.locator("#projects-container .project-card").count()==len(site["content"]["projects"])
                assert page.locator("#projects h2").text_content()==expected_text(lang,"projects.label")
                entries=site["content"].get("extension",[])
                assert page.locator("#extension-container .extension-card").count()==len(entries)
                assert page.locator("#extension .extension-initiative").count()==sum(len(e.get("initiatives",[])) for e in entries)
                for i,entry in enumerate(entries):
                    card=page.locator("#extension .extension-card").nth(i)
                    links=card.locator(".extension-logo-link")
                    assert links.count()==int(bool(entry.get("url")))
                    if entry.get("url"):
                        assert links.get_attribute("href")==entry["url"]
                        assert links.get_attribute("rel")=="noopener noreferrer"
                    if entry.get("logo"):
                        logo=card.locator(".extension-logo")
                        logo.scroll_into_view_if_needed()
                        logo.evaluate("(img) => img.decode()")
                        assert logo.get_attribute("src")==entry["logo"]
                assert page.locator("#extension h2").text_content()==expected_text(lang,"extension.label")
                assert page.locator("#about-affiliation .aff-block").count()==len(site["config"]["affiliations"])
                for i,aff in enumerate(site["config"]["affiliations"]):
                    if aff.get("logo"):
                        logo=page.locator("#about-affiliation .aff-block").nth(i).locator("img")
                        logo.wait_for(state="attached")
                        assert logo.get_attribute("src")==aff["logo"]
                assert page.locator("#about-paragraphs p").count()==sum(bool(p["text"].strip()) for p in site["about"]["paragraphs"])
                assert page.locator("#records-container figure").count()==len(site["records"])
                assert page.locator(".about-photo img").count()==len(site["config"]["aboutPhotos"])
                assert "script-src 'self'" in page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
                no_overflow(page)
                dimensions(page,".record-image-wrap");dimensions(page,".about-photo img")
                print(f"OK: {width}px / {lang}, medidas uniformes e navegação íntegra")
            page.get_by_role("button",name="pt",exact=True).click()
            page.locator("html[lang=pt-BR]").wait_for(state="attached")
            assert page.locator("button[data-lang=pt]").get_attribute("aria-pressed")=="true"
            assert not errors,errors
            page.close()
        # Stress independente da quantidade e dos IDs do conteúdo publicado.
        page=chromium.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        data=copy.deepcopy(site)
        fixture_id="teste-regressao-"
        data["about"]["paragraphs"].append({"id":fixture_id+"paragrafo","text":"Novo parágrafo "+"TextoLongo"*110})
        data["content"]["projects"].insert(0,{"id":fixture_id+"projeto","period":"2030","title":"Projeto atualizado: "+"TextoLongo"*100,"desc":"Projeto de teste","tags":[]})
        images=list((ROOT/"images/records").glob("*"))
        photo=next((p for p in images if p.suffix.lower() in {".jpg",".jpeg",".png",".webp"}),ROOT/site["config"]["photo"])
        for i in range(6):
            data["records"].append({"id":fixture_id+str(i),"image":photo.relative_to(ROOT).as_posix(),"title":"Registro de teste","year":"2030","context":"Teste","caption":'<script id="security-regression-marker">malicioso</script>' if i==0 else "Legenda","alt":"Descrição de teste"})
        entry={"id":fixture_id+"coletivo","period":"2030","title":"Novo coletivo","role":"Função","desc":"Descrição","url":"javascript:alert(1)","logo":"https://external.invalid/foto.png","initiatives":[{"id":fixture_id+"iniciativa","period":"2030","title":"Nova iniciativa: "+"TextoLongo"*110,"desc":"Exemplo"}]}
        data["content"].setdefault("extension",[]).append(entry)
        page.route("**/data/site.json",lambda r:r.fulfill(json=data))
        open_site(page,"en" if "en" in site["config"]["languages"]["active"] else "pt")
        assert page.locator("#about-paragraphs p").count()==sum(bool(p["text"].strip()) for p in data["about"]["paragraphs"])
        assert page.locator("#projects-container h3").first.inner_text().startswith("Projeto atualizado")
        assert page.locator("#records-container figure").count()==len(data["records"])
        assert page.locator("#security-regression-marker").count()==0
        assert page.locator("#record-"+fixture_id+"0 .record-desc").inner_text().startswith("<script")
        assert page.locator("#extension .extension-card").count()==len(data["content"]["extension"])
        extra=page.locator("#extension .extension-card").last
        assert extra.locator(".extension-initiative h4").inner_text().startswith("Nova iniciativa")
        assert extra.locator("a, img").count()==0
        dimensions(page,".record-image-wrap");no_overflow(page)
        print("OK: parágrafo novo, textos longos, seis registros adicionais, fallback de tradução e conteúdo não confiável")
        page.close()
        # Uma nova entrada de trajetória reativa automaticamente seção e menu.
        page=chromium.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        data=copy.deepcopy(site)
        data["content"]["trajectory"]=[{"id":"teste-trajetoria","period":"2030","title":"Experiência futura","institution":"Instituição","desc":"Exemplo somente para o teste."}]
        page.route("**/data/site.json",lambda r:r.fulfill(json=data))
        open_site(page,"pt")
        assert page.locator("#trajectory").is_visible()
        assert page.locator("#nav-menu a[href='#trajectory']").count()==1
        assert page.locator("#timeline-container h3").inner_text()=="Experiência futura"
        no_overflow(page)
        page.close()
        # Se não houver atuação, esconda seção e link do menu.
        page=chromium.new_page(viewport={"width":320,"height":800},reduced_motion="reduce")
        data=copy.deepcopy(site); data["content"]["extension"]=[]
        page.route("**/data/site.json",lambda r:r.fulfill(json=data))
        open_site(page,"pt")
        assert not page.locator("#extension").is_visible()
        assert page.locator("#nav-menu a[href='#extension']").count()==0
        no_overflow(page)
        page.close()
        # Não disponibilizar o editor no site público.
        page=chromium.new_page()
        for name in ("editor.html", "editor.css", "editor.js"):
            assert not (ROOT/name).exists(), f"Arquivo pessoal presente no site: {name}"
            response=page.goto(url+"/"+name)
            assert response.status==404, f"Editor ainda acessível: {name}"
        print("OK: arquivos do editor pessoal ausentes do site público")
        page.close()
        chromium.close()
finally:
    server.shutdown()
