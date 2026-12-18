"""Obtém cifras autorizadas do Cifralize e gera um CSV privado para o Louvor.

Não publica, não altera a biblioteca e não escolhe versões de outros artistas.
Exige autorização do provedor para a lista e para o uso pretendido.
"""
import argparse
import csv
import datetime
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

BASE = "https://www.cifralize.com.br"
HEADERS = {"User-Agent": "LouvorSourceResearch/1.0"}
LIMIT_BYTES = 2_000_000


def normalized(text):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()).strip()


def source_url(value):
    url = urllib.parse.urljoin(BASE, value)
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or parts.netloc not in ("www.cifralize.com.br", "cifralize.com.br"):
        raise ValueError("A origem precisa ser o Cifralize em HTTPS.")
    return url


class OnlyCifralizeRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, source_url(newurl))


def get(path):
    opener = urllib.request.build_opener(OnlyCifralizeRedirects())
    with opener.open(urllib.request.Request(source_url(path), headers=HEADERS), timeout=25) as response:
        data = response.read(LIMIT_BYTES + 1)
        if len(data) > LIMIT_BYTES:
            raise ValueError("Resposta acima do limite de 2 MB.")
        return data.decode("utf-8", errors="strict")


class ChartHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.chunks = []
        self.chords = 0
        self.sections = 0
        self.hidden = 0
        self.count = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        if tag == "div":
            if self.depth:
                self.depth += 1
            elif "chords-display" in classes:
                self.depth = 1
                self.count += 1
        if not self.depth:
            return
        if tag in ("script", "style", "template"):
            self.hidden += 1
        if not self.hidden:
            if "chord" in classes:
                self.chords += 1
            if "chord-section" in classes:
                self.sections += 1
            if tag == "br":
                self.chunks.append("\n")

    def handle_endtag(self, tag):
        if self.depth and tag in ("script", "style", "template"):
            self.hidden = max(0, self.hidden - 1)
        if tag == "div" and self.depth:
            self.depth -= 1

    def handle_data(self, data):
        if self.depth and not self.hidden:
            self.chunks.append(data)

    def chart(self):
        if self.count != 1 or self.depth:
            raise ValueError("Bloco de cifra ausente, repetido ou incompleto no HTML.")
        text = "".join(self.chunks).replace("\r\n", "\n").replace("\r", "\n").replace("\xa0", " ").replace("\u200b", "").strip("\n")
        if self.chords < 2 or not re.search(r"[A-Za-zÀ-ÿ]{4}.*[A-Za-zÀ-ÿ]{3}", text):
            raise ValueError("O HTML não contém letra e acordes suficientes para importar.")
        if len(text) > 680_000:
            raise ValueError("Cifra acima do limite do Louvor.")
        return text


def select_match(row, candidates):
    title = row["titulo"]
    # Equivalência já conferida no piloto; não aplicar aproximação genérica a outros títulos.
    aliases = {"acalma meu coracao": "acalma o meu coracao"}
    wanted = aliases.get(normalized(title), normalized(title))
    artist = row.get("artista", row.get("artista conforme o PDF", ""))
    artist = re.split(r"\s*\(vers[aã]o\b", artist, flags=re.I)[0]
    matches = {candidate["url"]: candidate for candidate in candidates
               if normalized(candidate.get("title", "")) == wanted
               and normalized(candidate.get("artist_name", "")) == normalized(artist)}
    if len(matches) != 1:
        raise ValueError("Correspondência única de título e artista não encontrada; conferir manualmente.")
    candidate = next(iter(matches.values()))
    if not re.fullmatch(r"/[a-z0-9-]+/[a-z0-9-]+/?", candidate["url"]):
        raise ValueError("Endereço da música inesperado.")
    return candidate


def collect(rows, request=get, pause=time.sleep, progress=print):
    imported, report = [], []
    for row in rows:
        entry = {"titulo": row["titulo"], "artista": row.get("artista", row.get("artista conforme o PDF", ""))}
        try:
            results = json.loads(request("/search?" + urllib.parse.urlencode({"q": row["titulo"], "format": "json"})))
            candidate = select_match(row, results.get("songs", []))
            key = candidate.get("key", "")
            if not re.fullmatch(r"[A-G][#b]?m?", key):
                raise ValueError("Tom da fonte não reconhecido; não inferir automaticamente.")
            pause(1)
            parser = ChartHTML()
            # A página principal inclui a cifra e possíveis avisos de tom/capotraste.
            html = request(candidate["url"])
            parser.feed(html)
            parser.close()
            chart = parser.chart()
            # Nunca transportar capotraste por inferência. A fonte deve ser revisada se o mencionar.
            if re.search(r"capotraste|capo\s*[:=]", html, re.I):
                raise ValueError("Fonte menciona capotraste; precisa conferir tom e formas antes da importação.")
            entry.update(status="obtida", fonte=source_url(candidate["url"]), tom=key,
                         caracteres=len(chart), acordes=parser.chords, secoes=parser.sections)
            imported.append({"titulo": row["titulo"], "artista": entry["artista"], "tom": key,
                             "cifra": chart, "fonte": entry["fonte"], "uso_privado": "sim"})
        except (ValueError, KeyError, TypeError, urllib.error.URLError, TimeoutError) as error:
            entry.update(status="pendente", motivo=str(error))
        report.append(entry)
        progress(f'{entry["titulo"]}: {entry["status"]}')
        pause(1)
    return imported, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lista", required=True, type=Path)
    parser.add_argument("--saida", required=True, type=Path)
    parser.add_argument("--limite", type=int, default=10)
    parser.add_argument("--autorizado", action="store_true", help="Confirma autorização para a coleta e uso privado desta lista.")
    args = parser.parse_args()
    if not args.autorizado:
        parser.error("Use somente com autorização do provedor e --autorizado.")
    if not 1 <= args.limite <= 500:
        parser.error("O limite deve estar entre 1 e 500.")
    output = args.saida.resolve()
    # Arquivos privados nunca entram em pastas do checkout/deploy.
    checkout = Path(__file__).resolve().parent.parent.parent
    if output.is_relative_to(checkout):
        parser.error("Salve o lote privado fora do checkout, em uma pasta pessoal.")
    report_path = output.with_suffix(".relatorio.json")
    if output.exists() or report_path.exists():
        parser.error("Escolha uma saída nova; arquivos existentes não serão sobrescritos.")
    with args.lista.open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file, delimiter=";"))[:args.limite]
    if not rows or "titulo" not in rows[0]:
        parser.error("Lista sem músicas ou sem coluna titulo.")
    songs, report = collect(rows)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("x", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=["titulo", "artista", "tom", "cifra", "fonte", "uso_privado"], delimiter=";")
        writer.writeheader()
        writer.writerows(songs)
    report_path.write_text(json.dumps({"gerado": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                                      "uso": "privado-interno-igreja", "obtidas": len(songs), "total": len(rows),
                                      "musicas": report}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(songs)}/{len(rows)} cifras obtidas. CSV privado: {output}")


if __name__ == "__main__":
    main()
