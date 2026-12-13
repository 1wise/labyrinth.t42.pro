# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
"""Exercise the real HTTP processes on loopback, without keys, booting or SSH."""
import io
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.parse import urlencode
from urllib.request import build_opener, ProxyHandler
from zipfile import ZipFile

RAIZ = Path(__file__).resolve().parents[1]
WEB = RAIZ / "web"
HTTP = build_opener(ProxyHandler({}))


def libre():
    with socket.socket() as sock:
        sock.bind(("127.0.10.1", 0))
        return sock.getsockname()[1]


def pedir(url, datos=None):
    if not url.startswith("http://127.0.10.1:"):
        raise ValueError("Loopback only")
    with HTTP.open(url, datos, timeout=5) as resp:
        return resp.read()


def cerrar(proc):
    proc.terminate()
    try:
        proc.wait(timeout=4)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()


def esperar(proc, url):
    for _ in range(100):
        if proc.poll() is not None:
            raise RuntimeError(f"{url} exited with {proc.returncode}")
        try:
            pedir(url)
            return
        except OSError:
            time.sleep(0.05)
    raise TimeoutError(url)


class Integracion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Copy exactly the public sources. A developer's .env must stay outside the test.
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        base = Path(tmp.name)
        src = base / "web"
        cls.archivos = json.loads((WEB / "export.json").read_text())
        for rel in cls.archivos:
            (src / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(WEB / rel, src / rel)
        shutil.copytree(WEB / "dist", src / "dist")
        (src / "node_modules").symlink_to(WEB / "node_modules", target_is_directory=True)
        (src / ".env").write_text("TEST_VALUE=local\n")
        (src / "local.txt").write_text("local")
        (src / "catalog.json").write_text("{}")
        (src / "private.key").write_text("local")
        (src / "enlace").symlink_to(src / ".env")
        puerto = libre()
        cls.web = f"http://127.0.10.1:{puerto}"
        env = dict(PATH=os.environ["PATH"], NODE_ENV="production", HOST="127.0.10.1",
                   PORT=str(puerto), APP_URL=cls.web)
        node = subprocess.Popen(["node", "server.ts"], cwd=src, env=env)
        cls.addClassCleanup(cerrar, node)
        esperar(node, cls.web + "/api/health")
        puerto = libre()
        cls.pxe = f"http://127.0.10.1:{puerto}/t42.ipxe"
        proc = subprocess.Popen([sys.executable, "-B", str(RAIZ / "t42d/t42d.py"),
                                 "--port", str(puerto), "--db", str(base / "test.sqlite3"),
                                 "--web-origin", cls.web], cwd=base)
        cls.addClassCleanup(cerrar, proc)
        esperar(proc, cls.pxe)

    def test_salud(self):
        self.assertIn(b'<div id="root"', pedir(self.web + "/"))
        self.assertEqual(json.loads(pedir(self.web + "/api/health"))["platformMode"], "excalibur_web")
        self.assertTrue(json.loads(pedir(self.web + "/api/ai/providers"))["providers"])
        config = json.loads(pedir(self.web + "/api/platform-config"))
        nodos = {s["subdominio"]: s for s in config["ecosistema"]["subdominios"]}
        self.assertEqual(nodos["go.t42.pro"]["servidor"], "Excalibur (127.0.9.1)")
        self.assertEqual(nodos["go.t42.pro"]["origenAlternativo"], "https://go.1wise.es")
        self.assertIn("127.0.10.1:8042", nodos["pxe.t42.pro"]["servidor"])
        self.assertIn("127.0.10.1:3000", nodos["labyrinth.t42.pro"]["servidor"])

    def test_zip(self):
        with ZipFile(io.BytesIO(pedir(self.web + "/api/download/project-zip"))) as archivo:
            self.assertIsNone(archivo.testzip())
            prefijo = "labyrinth.t42.pro/"
            nombres = set(archivo.namelist())
            self.assertIn(prefijo + "dist/index.html", nombres)
            fuentes = {n for n in nombres if not n.startswith(prefijo + "dist/")}
            self.assertEqual(fuentes, {prefijo + f for f in self.archivos})

    def test_anonimos(self):
        def anonimo():
            return json.loads(pedir(self.web + "/api/daemons/status"))["session"]["sessionId"]
        self.assertNotEqual(anonimo(), anonimo())

    def test_equipo_hasta_receta(self):
        sid = re.search(r"set t42_sid ([a-f0-9]{48})", pedir(self.pxe).decode())[1]
        def elegir(op):
            return pedir(self.pxe, urlencode(dict(sid=sid, op=op)).encode()).decode()
        for op in ("duo", "rol0", "listo", "iniciar", "mirar", "b17"):
            self.assertTrue(elegir(op).startswith("#!ipxe"))
        def seguir(menu, paso):
            enlaces = re.findall(r"^chain --autofree --replace (\S+)", menu, re.M)
            url = next(u for u in enlaces if "step=" + paso in u)
            self.assertTrue(url.startswith(self.web + "/t42.ipxe?"))
            self.assertNotIn(sid, url)
            return pedir(url).decode()
        ficha = seguir(elegir("ficha"), "acuse_r17")
        self.assertIn("FICHA T-02", ficha)
        catalogo = seguir(ficha, "recetas")
        self.assertNotIn("kernel ", seguir(catalogo, "validar&receta=AUX-R1"))
        correcta = seguir(catalogo, "validar&receta=AUX-R2")
        self.assertIn("choose --default volver", correcta)
        self.assertIn("kernel ", correcta)
        otra = pedir(self.web + "/t42.ipxe?step=validar&receta=AUX-R2").decode()
        self.assertNotIn("kernel ", otra)
