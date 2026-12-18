"""Testes reais de navegador, sem escrever no GitHub nem consultar tradução externa."""
import copy
import json
import threading
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image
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
                assert page.locator("#nav-menu a").count()==7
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
        data["records"][0]["caption"]='<script id="security-regression-marker">malicioso</script>'
        page.route("**/data/site.json",lambda r:r.fulfill(json=data))
        open_site(page,"en")
        assert page.locator("#about-paragraphs p").count()==5
        assert page.locator("#projects-container h3").inner_text().startswith("Projeto atualizado")
        assert page.locator("#records-container figure").count()==8
        assert page.locator("#security-regression-marker").count()==0
        assert page.locator("#record-0 .record-desc").inner_text().startswith("<script")
        dimensions(page,".record-image-wrap");no_overflow(page)
        print("OK: parágrafo novo, textos longos, oito registros, fallback de tradução e conteúdo não confiável")
        page.close()
        # A ferramenta prepara e baixa imagem, sem enviar o original a servidor.
        with tempfile.TemporaryDirectory() as temp:
            file=Path(temp)/"original.jpg"
            img=Image.new("RGB",(2200,1000),"#492f16");exif=Image.Exif();exif[270]="Teste privado"
            img.save(file,exif=exif)
            page=chromium.new_page(accept_downloads=True)
            page.goto(url+"/editor.html")
            page.locator("#download-content").wait_for()
            page.locator("#photo").set_input_files(file)
            page.get_by_role("button",name="Preparar imagem",exact=True).click()
            page.locator("#download-image:not([disabled])").wait_for()
            with page.expect_download() as event: page.locator("#download-image").click()
            image=event.value.path()
            with Image.open(image) as cleaned:
                assert max(cleaned.size)<=1600 and not cleaned.getexif()
                assert image.stat().st_size<=500000
            with page.expect_download() as event: page.locator("#download-content").click()
            downloaded=json.loads(event.value.path().read_text())
            assert downloaded["config"]["name"]==site["config"]["name"]
            print("OK: editor exporta JSON e imagem redimensionada sem EXIF")
            page.close()
        chromium.close()
finally:
    server.shutdown()
