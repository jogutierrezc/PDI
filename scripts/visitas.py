#!/usr/bin/env python3
"""Cuenta visitantes en los registros del servidor web.  Uso: visitas.py registro.gz [paises.csv.gz]

Un visitante es una pareja dirección + navegador; «recurrente» es quien volvió otro día.
Es una aproximación: varias personas tras la misma red se pueden contar como una.
"""
import bisect, csv, gzip, ipaddress, re, sys
from collections import Counter, defaultdict
from datetime import datetime

LINEA = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "(GET|HEAD) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"(?: "([^"]*)")?')
ROBOT = re.compile(r"bot|crawl|spider|slurp|curl|wget|python|java/|go-http|okhttp|axios|headless|monitor|uptime|preview|scan|facebookexternalhit|whatsapp|^-?$", re.I)
ARCHIVO = re.compile(r"\.(js|css|png|jpe?g|webp|svg|ico|woff2?|json|webmanifest)$", re.I)


def aparato(ua):
    if re.search(r"iPad|Tablet", ua) or ("Android" in ua and "Mobile" not in ua):
        return "Tableta"
    return "Celular" if re.search(r"Mobi|iPhone|Android", ua) else "Computador"


def leer(ruta):
    """Visitantes con al menos una página y algún archivo de la página (los rastreadores no los piden)."""
    paginas, con_archivos, lineas = defaultdict(list), set(), set()
    with gzip.open(ruta, "rt", errors="replace") as f:
        for texto in f:
            m = LINEA.match(texto)
            if not m or texto in lineas:
                continue
            lineas.add(texto)
            remota, fecha, _, url, estado, ua, reenviada = m.groups()
            if estado not in ("200", "304") or ROBOT.search(ua):
                continue
            ip = reenviada.split(",")[0].strip() if reenviada and reenviada != "-" else remota
            url = url.split("?")[0]
            quien = (ip, ua)
            if ARCHIVO.search(url):
                con_archivos.add(quien)
            elif "." not in url.rsplit("/", 1)[-1] or url.endswith(".html"):
                paginas[quien].append(datetime.strptime(fecha.split()[0], "%d/%b/%Y:%H:%M:%S"))
    return {q: v for q, v in paginas.items() if q in con_archivos}


def buscador(ruta):
    desde, hasta, pais = [], [], []
    if ruta:
        with gzip.open(ruta, "rt") as f:
            for a, b, c in csv.reader(f):
                if ":" not in a:
                    desde.append(int(ipaddress.ip_address(a)))
                    hasta.append(int(ipaddress.ip_address(b)))
                    pais.append(c)

    def de(ip):
        try:
            d = ipaddress.ip_address(ip)
        except ValueError:
            return "Sin identificar"
        if d.is_private:
            return "Red interna"
        if d.version != 4 or not desde:
            return "Sin identificar"
        i = bisect.bisect_right(desde, int(d)) - 1
        return pais[i] if i >= 0 and int(d) <= hasta[i] else "Sin identificar"

    return de


def tabla(titulo, cuenta, total):
    print(f"\n{titulo}")
    for k, v in cuenta.most_common(15):
        print(f"  {k:<18}{v:>8,}  {v * 100 / total:5.1f} %".replace(",", "."))


def main():
    visitantes = leer(sys.argv[1])
    if not visitantes:
        sys.exit("No hay visitas en esos registros.")
    pais = buscador(sys.argv[2] if len(sys.argv) > 2 else None)
    total = len(visitantes)
    todas = [d for v in visitantes.values() for d in v]
    vuelven = sum(len({d.date() for d in v}) > 1 for v in visitantes.values())
    print(f"Periodo con registros: {min(todas):%d/%m/%Y} a {max(todas):%d/%m/%Y}")
    print(f"Visitantes: {total:,}   Nuevos (un solo día): {total - vuelven:,}   Recurrentes: {vuelven:,}".replace(",", "."))
    print(f"Cargas de página: {len(todas):,}".replace(",", "."))
    tabla("Por país", Counter(pais(ip) for ip, _ in visitantes), total)
    tabla("Por dispositivo", Counter(aparato(ua) for _, ua in visitantes), total)
    meses = defaultdict(set)
    for q, v in visitantes.items():
        for d in v:
            meses[d.strftime("%Y-%m")].add(q)
    print("\nVisitantes por mes")
    for m in sorted(meses):
        print(f"  {m}  {len(meses[m]):>8,}".replace(",", "."))


if __name__ == "__main__":
    main()
