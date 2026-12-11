# Une fuente.html con las caras de Pilo (data URI) en index.html.
import base64, pathlib
aqui = pathlib.Path(__file__).parent
html = (aqui / "fuente.html").read_text()
for cara in ("feliz", "piensa", "cuidado", "bien"):
    datos = (aqui / f"../../public/pilo-moods/{cara}-320.webp").read_bytes()
    html = html.replace("{{%s}}" % cara, "data:image/webp;base64," + base64.b64encode(datos).decode())
(aqui / "index.html").write_text(html)
print(len(html))
