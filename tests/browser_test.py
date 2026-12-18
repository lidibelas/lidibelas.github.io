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
    page.locator(".record-img").first.wait_for(state="attached", timeout=10000)
    page.locator(".record-img").first.scroll_into_view_if_needed(timeout=10000)
    box = page.locator(".record-img").first.bounding_box()
    if not box or box["height"] <= 0:
        print(page.evaluate("""() => {let el = document.querySelector('.record-img'); const result=[]; while(el){const r=el.getBoundingClientRect(),s=getComputedStyle(el);result.push([el.tagName,el.className,r.width,r.height,s.display,s.gridTemplateColumns,s.gridColumn,s.width,s.height,s.aspectRatio]);el=el.parentElement;}return result}"""),flush=True)
        raise AssertionError("A imagem não reservou altura")
def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Transbordamento horizontal"
def dimensions(page,selector):
    cards=page.locator(selector).all()
    assert len(cards)>=2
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
            for lang in ["pt","en","es"]:
                open_site(page,lang)
                assert page.locator("#nav-menu a").count()==7+bool(site["content"]["trajectory"])
                assert page.locator("#trajectory").is_visible()==bool(site["content"]["trajectory"])
                assert page.locator("#nav-menu a[href='#trajectory']").count()==int(bool(site["content"]["trajectory"]))
                assert page.locator("#projects-container .project-card").count()==len(site["content"]["projects"])
                project_title={"pt":"Projetos de pesquisa","en":"Research projects","es":"Proyectos de investigación"}[lang]
                assert page.locator("#projects h2").inner_text()==project_title
                assert page.locator("#extension").is_visible()
                assert page.locator("#extension-container .extension-card").count()==len(site["content"]["extension"])
                assert page.locator("#extension .extension-initiative").count()==1
                assert page.locator("#extension .extension-logo-link").get_attribute("href")=="https://www.instagram.com/cacisoufba/"
                assert page.locator("#extension .extension-logo-link").get_attribute("rel")=="noopener noreferrer"
                page.locator("#extension .extension-logo").scroll_into_view_if_needed()
                page.wait_for_function("document.querySelector('#extension .extension-logo').naturalWidth > 0")
                expected={"pt":"Extensão e representação estudantil","en":"University outreach and student representation","es":"Extensión universitaria y representación estudiantil"}[lang]
                assert page.locator("#extension h2").inner_text()==expected
                assert page.locator("#about-affiliation img[src$='caciso.png']").count()==0
                assert page.locator("#about-paragraphs p").count()==len(site["about"]["paragraphs"])
                assert page.locator("#records-container figure").count()==len(site["records"])
                assert "script-src 'self'" in page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
                no_overflow(page)
                dimensions(page,".record-image-wrap");dimensions(page,".about-photo img")
                print(f"OK: {width}px / {lang}, medidas uniformes e navegação íntegra")
            page.get_by_role("button",name="pt",exact=True).click()
            page.locator("html[lang=pt-BR]").wait_for(state="attached")
            assert page.locator("button[data-lang=pt]").get_attribute("aria-pressed")=="true"
            assert not errors,errors
            page.close()
        # Stress de futuras alterações: conteúdo longo, 8 registros e 5° parágrafo.
        page=chromium.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        data=copy.deepcopy(site)
        data["about"]["paragraphs"].append({"id":"novo","text":"Novo parágrafo "+"TextoLongo"*110})
        data["content"]["projects"][0]["title"]="Projeto atualizado: "+"TextoLongo"*100
        for i in range(6):
            item=copy.deepcopy(data["records"][i%2]); item["id"]=f"novo-{i}";data["records"].append(item)
        data["content"]["extension"][0]["initiatives"][0]["title"]="Nova iniciativa: "+ "TextoLongo"*110
        extra=copy.deepcopy(data["content"]["extension"][0]); extra["id"]="novo-coletivo"; extra["title"]="Novo coletivo"
        extra["url"]="javascript:alert(1)"; extra["logo"]="https://external.invalid/foto.png"
        data["content"]["extension"].append(extra)
        data["records"][0]["caption"]='<script id="security-regression-marker">malicioso</script>'
        page.route("**/data/site.json",lambda r:r.fulfill(json=data))
        open_site(page,"en")
        assert page.locator("#about-paragraphs p").count()==5
        assert page.locator("#projects-container h3").first.inner_text().startswith("Projeto atualizado")
        assert page.locator("#records-container figure").count()==8
        assert page.locator("#security-regression-marker").count()==0
        assert page.locator("#record-0 .record-desc").inner_text().startswith("<script")
        assert page.locator("#extension .extension-card").count()==2
        assert page.locator("#extension .extension-initiative h4").first.inner_text().startswith("Nova iniciativa")
        assert page.locator("#extension .extension-card").nth(1).locator("a, img").count()==0
        dimensions(page,".record-image-wrap");no_overflow(page)
        print("OK: parágrafo novo, textos longos, oito registros, fallback de tradução e conteúdo não confiável")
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
