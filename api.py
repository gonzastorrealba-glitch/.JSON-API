"""API local de Monster Hunter Rise y Sunbreak."""

import argparse
from collections import defaultdict
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import parse_qs, unquote, urlsplit


ELEMENTOS = ("fuego", "agua", "hielo", "rayo", "dragón")
FORMAS = ("base", "apex", "especie_rara", "subespecie", "variante", "elevado", "forma_especial")


def normalizar(texto):
    texto = unicodedata.normalize("NFKD", texto.casefold())
    return "".join(c for c in texto if not unicodedata.combining(c)).strip()


def slug(texto):
    return re.sub(r"[^a-z0-9]+", "-", normalizar(texto)).strip("-")


class ErrorAPI(ValueError):
    def __init__(self, estado, mensaje):
        super().__init__(mensaje)
        self.estado = estado


class Catalogo:
    def __init__(self, ruta):
        datos = json.loads(ruta.read_text(encoding="utf-8"))
        self.version = datos["version_del_juego"]
        self.fuentes = datos["fuentes"]
        self.familias = defaultdict(list)
        self.por_id = {}
        self.por_alias = {}
        self.resumenes = []
        for ficha in sorted(datos["monstruos"], key=lambda fila: normalizar(fila["nombre"])):
            identificador = ficha["id"]
            resumen = {key: valor for key, valor in ficha.items()
                       if key not in {"zonas", "fuente", "especie_origen"}}
            resumen["debilidades"] = self.debilidades(ficha["zonas"])
            self.resumenes.append(resumen)
            self.por_id[identificador] = {**ficha, "debilidades": resumen["debilidades"]}
            self.familias[ficha["familia"]].append(resumen)
            for nombre in (ficha["nombre"], ficha["nombre_en"]):
                alias = slug(nombre)
                if alias in self.por_alias and self.por_alias[alias] != identificador:
                    raise ValueError(f"Alias duplicado en el catálogo: {alias}")
                self.por_alias[alias] = identificador

    @staticmethod
    def debilidades(zonas):
        iniciales = [zona for zona in zonas if zona["fase"] in (0, "normal")]
        if not iniciales:
            return []
        maximos = {elemento: max(zona["valores"][elemento] for zona in iniciales)
                   for elemento in ELEMENTOS}
        mejor = max(maximos.values())
        return [elemento for elemento, valor in maximos.items() if valor == mejor and valor > 0]

    def ficha(self, nombre):
        clave = slug(nombre)
        ficha = self.por_id.get(clave) or self.por_id.get(self.por_alias.get(clave))
        if ficha is None:
            raise ErrorAPI(HTTPStatus.NOT_FOUND, "Monstruo no encontrado.")
        return ficha

    def familia(self, ficha):
        miembros = self.familias[ficha["familia"]]
        return {
            "familia": ficha["familia"],
            "base": next((m for m in miembros if m["forma"] == "base"), None),
            "variantes": [m for m in miembros if m["forma"] != "base"],
        }

    def listar(self, consulta):
        tipos = sorted({m["tipo"] for m in self.resumenes})
        validar_parametros(consulta, {
            "q": None, "juego": ("rise", "sunbreak"), "tamano": ("grande", "pequeno"),
            "tipo": tipos, "forma": FORMAS, "debilidad": ELEMENTOS,
            "limite": None, "offset": None,
        })
        limite = entero(consulta, "limite", 25, 1, 112)
        offset = entero(consulta, "offset", 0, 0)
        busqueda = slug(consulta.get("q", ""))
        resultados = []
        for ficha in self.resumenes:
            if busqueda and not any(busqueda in slug(ficha[campo]) for campo in ("nombre", "nombre_en", "id")):
                continue
            if any(k in consulta and normalizar(consulta[k]) != normalizar(ficha[k])
                   for k in ("juego", "tamano", "tipo", "forma")):
                continue
            if "debilidad" in consulta and normalizar(consulta["debilidad"]) not in {
                normalizar(elemento) for elemento in ficha["debilidades"]
            }:
                continue
            resultados.append(ficha)
        return {"total": len(resultados), "limite": limite, "offset": offset,
                "resultados": resultados[offset:offset + limite]}


def validar_parametros(consulta, permitidos):
    for clave, valor in consulta.items():
        if clave not in permitidos:
            raise ErrorAPI(HTTPStatus.BAD_REQUEST, f"Parámetro desconocido: {clave}.")
        if not valor.strip():
            raise ErrorAPI(HTTPStatus.BAD_REQUEST, f"El parámetro {clave} está vacío.")
        opciones = permitidos[clave]
        if opciones is not None and normalizar(valor) not in map(normalizar, opciones):
            raise ErrorAPI(HTTPStatus.BAD_REQUEST, f"Valores válidos de {clave}: {', '.join(opciones)}.")


def entero(consulta, clave, defecto, minimo, maximo=None):
    valor = consulta.get(clave, str(defecto))
    if not re.fullmatch(r"[0-9]{1,9}", valor):
        raise ErrorAPI(HTTPStatus.BAD_REQUEST, f"{clave} debe ser un entero positivo o cero.")
    numero = int(valor)
    if numero < minimo or (maximo is not None and numero > maximo):
        rango = f"{minimo} a {maximo}" if maximo is not None else f"{minimo} en adelante"
        raise ErrorAPI(HTTPStatus.BAD_REQUEST, f"{clave} debe estar en el rango {rango}.")
    return numero


BASE_JSON = Path(__file__).resolve().parents[1] / 'public/db.json'
CATALOGO = Catalogo(BASE_JSON if BASE_JSON.is_file() else Path(__file__).with_name("monstruos.json"))


def responder(destino):
    try:
        url = urlsplit(destino)
        parametros = parse_qs(url.query, keep_blank_values=True, max_num_fields=16)
    except ValueError:
        raise ErrorAPI(HTTPStatus.BAD_REQUEST, "URL o consulta inválida.") from None
    if any(len(valores) != 1 for valores in parametros.values()):
        raise ErrorAPI(HTTPStatus.BAD_REQUEST, "Cada parámetro se puede enviar una sola vez.")
    consulta = {clave: valores[0] for clave, valores in parametros.items()}
    ruta = url.path.rstrip("/") or "/"
    if ruta == "/":
        validar_parametros(consulta, {})
        return {
            "nombre": "API de Monster Hunter Rise y Sunbreak",
            "version_del_juego": CATALOGO.version,
            "rutas": ["/monstruos", "/monstruos/{id}", "/monstruos/{id}/variantes",
                      "/monstruos/{id}/zonas", "/catalogo"],
        }
    if ruta == "/catalogo":
        validar_parametros(consulta, {})
        resumenes = CATALOGO.resumenes
        return {
            "version_del_juego": CATALOGO.version,
            "total": len(resumenes),
            "por_juego": {juego: sum(m["juego"] == juego for m in resumenes)
                          for juego in ("rise", "sunbreak")},
            "por_tamano": {tamano: sum(m["tamano"] == tamano for m in resumenes)
                           for tamano in ("grande", "pequeno")},
            "tipos": sorted({m["tipo"] for m in resumenes}),
            "formas": list(FORMAS),
            "elementos": list(ELEMENTOS),
            "fuentes": CATALOGO.fuentes,
        }
    if ruta == "/monstruos":
        return CATALOGO.listar(consulta)
    coincidencia = re.fullmatch(r"/monstruos/([^/]+)(?:/(variantes|zonas))?", ruta)
    if coincidencia:
        ficha = CATALOGO.ficha(unquote(coincidencia[1]))
        if coincidencia[2] == "zonas":
            validar_parametros(consulta, {"fase": None})
            zonas = ficha["zonas"]
            if "fase" in consulta:
                fase = normalizar(consulta["fase"])
                zonas = [z for z in zonas if normalizar(str(z["fase"])) == fase]
            return {"id": ficha["id"], "zonas": zonas}
        validar_parametros(consulta, {})
        familia = CATALOGO.familia(ficha)
        if coincidencia[2] == "variantes":
            return familia
        return {**ficha, "variantes": familia["variantes"]}
    raise ErrorAPI(HTTPStatus.NOT_FOUND, "Ruta no encontrada.")


class ServidorAPI(BaseHTTPRequestHandler):
    def enviar_json(self, estado, datos, cuerpo=True, cabeceras=None):
        contenido = json.dumps(datos, ensure_ascii=False).encode("utf-8")
        self.send_response(estado)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        for nombre, valor in (cabeceras or {}).items():
            self.send_header(nombre, valor)
        self.end_headers()
        if cuerpo:
            self.wfile.write(contenido)

    def do_GET(self):
        try:
            datos = responder(self.path)
        except ErrorAPI as error:
            self.enviar_json(error.estado, {"error": str(error)}, self.command != "HEAD")
        else:
            self.enviar_json(HTTPStatus.OK, datos, self.command != "HEAD")

    do_HEAD = do_GET

    def metodo_no_permitido(self):
        self.enviar_json(HTTPStatus.METHOD_NOT_ALLOWED, {"error": "Método no permitido."},
                         cabeceras={"Allow": "GET, HEAD"})

    do_POST = do_PUT = do_PATCH = do_DELETE = metodo_no_permitido


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parametros = parser.parse_args()
    with ThreadingHTTPServer((parametros.host, parametros.port), ServidorAPI) as servidor:
        print(f"API disponible en http://{parametros.host}:{servidor.server_port}", flush=True)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
