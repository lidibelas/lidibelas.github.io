import json
import sys
import tempfile
import unittest
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from site_data import ROOT, load_site, validate, extract
from translate_locales import update, chunks
from prepare_images import prepared_bytes, check_all, check_file

class SiteTests(unittest.TestCase):
    def test_content_and_images(self):
        validate(load_site())
        check_all()
    def test_invalid_image(self):
        s = load_site()
        s["records"] = [{"id":"teste","image":"https://external.invalid/photo.jpg","title":"Teste","context":"Evento","caption":"Legenda","alt":"Descrição"}]
        with self.assertRaises(ValueError): validate(s)
    def test_duplicate_ids(self):
        s = load_site()
        row={"id":"teste","image":"https://external.invalid/photo.jpg","title":"Teste","context":"Evento","caption":"Legenda","alt":"Descrição"}
        s["records"]=[row,row.copy()]
        with self.assertRaises(ValueError): validate(s)
    def test_add_paragraph_and_reorder(self):
        s = load_site()
        expected = extract(s)
        s["records"].reverse()
        s["about"]["paragraphs"].append({"id":"extra","text":"Mais um parágrafo."})
        new = extract(s)
        self.assertEqual(new["about.extra"], "Mais um parágrafo.")
        for k in expected: self.assertEqual(new[k],expected[k])
    def test_extension(self):
        s = load_site()
        entry={"id":"teste-extensao","title":"Coletivo","role":"Função","period":"2030","desc":"Descrição","logo":"","url":"","initiatives":[{"id":"teste","title":"Iniciativa","period":"2030","desc":"Descrição"}]}
        s["content"]["extension"]=[entry]
        prefix = "extension." + entry["id"] + "."
        self.assertEqual(extract(s)[prefix+"title"],entry["title"])
        initiative=entry["initiatives"][0]
        self.assertEqual(extract(s)[prefix+"initiatives."+initiative["id"]+".desc"],initiative["desc"])
        entry["logo"]="https://external.invalid/logo.png"
        with self.assertRaises(ValueError): validate(s)
        entry["logo"]=""
        entry["url"]="javascript:alert(1)"
        with self.assertRaises(ValueError): validate(s)
        entry["url"]=""
        entry["initiatives"].append(initiative)
        with self.assertRaises(ValueError): validate(s)
        s["content"]["extension"]=[]
        validate(s)
        del s["content"]["extension"]
        validate(s)
    def test_translate_changed_and_manual(self):
        old = {"a":{"source":"antigo","translation":"old"},"b":{"source":"igual","translation":"same"},"c":{"source":"anterior","translation":"previous"}}
        target = {"a":"old","b":"same","c":"Manually edited"}
        source = {"a":"novo","b":"igual","c":"nova","d":"novo campo"}
        calls = []
        def fake(s,l):
            calls.append(s);return "TR:"+s
        translated,state,pending = update(source,target,old,"en",fake)
        self.assertEqual(calls,["novo","novo campo"])
        self.assertEqual(translated["c"],"Manually edited")
        self.assertEqual(state["c"]["source"],"nova")
        self.assertFalse(pending)
        failed,state,pending = update(source,target,old,"en",lambda s,l:None)
        self.assertEqual(failed["a"],"old");self.assertEqual(state["a"]["source"],"antigo")
        self.assertEqual(pending,["a","d"])
    def test_long_unicode(self):
        s = "Estudante em Antropologia — Ciência e cultura. " * 80
        parts = list(chunks(s.strip()))
        self.assertTrue(all(len(p.encode("utf-8"))<=450 for p in parts))
        self.assertEqual(" ".join(parts),s.strip())
    def test_clean_metadata(self):
        with tempfile.TemporaryDirectory() as tmp:
            original=Path(tmp)/"source.jpg"; out=Path(tmp)/"clean.jpg"
            img=Image.new("RGB",(1800,900),"#394755"); exif=Image.Exif();exif[270]="EXIF teste";exif[274]=6
            img.save(original,exif=exif)
            out.write_bytes(prepared_bytes(original,"about","JPEG"))
            check_file(out,"about")
            with Image.open(out) as cleaned: self.assertLess(cleaned.width,cleaned.height)

if __name__ == "__main__": unittest.main()
