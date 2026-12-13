# Timestamp: 2026-12-13 | Version: 0.2.0 | Author & Credits: https://www.alawise.es/1-s
import argparse
import re
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from urllib.request import build_opener, ProxyHandler
from urllib.error import HTTPError
from t42d import origen_web, inicializar, Pasarela, ThreadingHTTPServer


class Silenciosa(Pasarela):
    origen = "https://labyrinth.t42.pro"

    def log_message(self, *args):
        pass


class Pruebas(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        srv = ThreadingHTTPServer(("127.0.10.1", 0), Silenciosa)
        srv.ruta = tmp.name + "/test.sqlite3"
        inicializar(srv.ruta)
        self.url = f"http://127.0.10.1:{srv.server_port}/t42.ipxe"
        threading.Thread(target=srv.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)

    def pedir(self, sid="", op="ver", **datos):
        body = urlencode(dict(sid=sid, op=op, **datos)).encode() if sid else None
        with build_opener(ProxyHandler({})).open(self.url, body, timeout=4) as resp:
            self.assertEqual(resp.headers["Cache-Control"], "no-store")
            menu = resp.read().decode("ascii")
            self.assertTrue(menu.startswith("#!ipxe\n"))
            return menu

    def alta(self):
        return re.search(r"set t42_sid ([a-f0-9]{48})", self.pedir())[1]

    def crear(self, sid, tipo="duo"):
        return re.search(r"Equipo ([A-F0-9]{8})", self.pedir(sid, tipo))[1]

    def test_labyrinth(self):
        entrada = self.url
        self.url = entrada.replace("/t42.ipxe", "/labyrinth.ipxe")
        sid = self.alta()
        cod = self.crear(sid)
        self.url = entrada
        self.assertIn(cod, self.pedir(sid))

    def test_duo(self):
        a, b, c = [self.alta() for _ in range(3)]
        cod = self.crear(a)
        self.assertIn("Elige una plaza", self.pedir(a, "listo"))
        self.pedir(a, "rol0")
        self.pedir(a, "listo")
        self.assertIn("R17 recibido", self.pedir(a, "iniciar"))
        self.pedir(a, "mirar")
        self.assertIn("(2/2)", self.pedir(b, "unir", codigo=cod.lower()))
        self.assertIn("Equipo completo", self.pedir(c, "unir", codigo=cod))
        self.pedir(b, "rol1")
        self.pedir(b, "listo")
        self.assertIn("Maria pregunta", self.pedir(b, "p22"))
        self.assertNotIn("session=", self.pedir(b, "ficha"))
        self.assertIn("item ficha ", self.pedir(b, "b17"))
        enlace = self.pedir(b, "ficha")
        self.assertEqual(enlace, self.pedir(a, "ficha"))
        self.assertRegex(enlace, r"https://labyrinth[.]t42[.]pro/t42[.]ipxe[?]step=acuse_r17&session=[0-9a-f]{32} ")
        for privado in (a, b, cod):
            self.assertNotIn(privado, enlace)
        self.assertIn("Pagina recuperada", self.pedir(a, "caso"))
        self.pedir(a, "salir")
        self.assertIn("item cronista ", self.pedir(b))

    def test_origen(self):
        for valor in ("https://labyrinth.t42.pro/extra", "http://example.com", "https://example.com\nexit"):
            with self.assertRaises(argparse.ArgumentTypeError):
                origen_web(valor)

    def test_expedientes(self):
        def expediente():
            sid = self.alta()
            self.crear(sid)
            for op in ("rol0", "listo", "iniciar", "mirar", "b17"):
                self.pedir(sid, op)
            return self.pedir(sid, "ficha")
        self.assertNotEqual(expediente(), expediente())

    def test_reserva(self):
        a, b = self.alta(), self.alta()
        self.pedir(b, "unir", codigo=self.crear(a))
        with ThreadPoolExecutor(2) as pool:
            menus = list(pool.map(lambda u: self.pedir(u, "rol1"), [a, b]))
        self.assertEqual(sum("Plaza ocupada" in m for m in menus), 1)
        self.assertEqual(sum("Tu plaza" in m for m in menus), 1)

    def test_cuarteto(self):
        grupo = [self.alta() for _ in range(4)]
        a, b = grupo[:2]
        cod = self.crear(a, "cuatro")
        for i, sid in enumerate(grupo):
            if i:
                self.pedir(sid, "unir", codigo=cod)
            self.pedir(sid, f"rol{i}")
            self.pedir(sid, "listo")
        self.pedir(a, "cronista1")
        self.assertIn("Cronista: Gemini", self.pedir(b, "cronista3"))
        self.assertIn("Mi angelito: DeepSeek", self.pedir(b, "angel2"))
        self.assertIn("Mi angelito: t42", self.pedir(a))
        self.assertIn("R17 recibido", self.pedir(a, "iniciar"))

    def test_aislamiento(self):
        a, b = self.alta(), self.alta()
        self.crear(a)
        self.crear(b)
        self.pedir(a, "rol1")
        self.assertIn("item rol1 ", self.pedir(b))
        with self.assertRaises(HTTPError) as err:
            self.pedir(b, extra="omit")
        err.exception.close()
        self.assertEqual(err.exception.code, 400)
