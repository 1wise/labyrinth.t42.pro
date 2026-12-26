# Guía de Beta Test y Desarrollo Futuro — `labyrinth.t42.pro` (`t42.pro`)

> **t42 · Tea for Two**  
> *«Hay tiempo para una taza de té antes de decidir.»*

Este documento acompaña al paquete completo de **Beta Test (`v1.0-beta.1`)** de **`labyrinth.t42.pro`** (repositorio oficial `https://github.com/1wise/labyrinth.t42.pro`, correo operativo `jeeves@t42.pro`).

---

## 1. Arquitectura completa del conjunto

| Subdominio / Componente | Estado | Servidor | Qué incluye |
| --- | --- | --- | --- |
| **`labyrinth.t42.pro`** | Beta pública lista | Excalibur (`127.0.10.1:3000`) | 3 Sagas + 4 Fases de Angelitos (María, Confucio, Francisco, Cyrano) + Mesa Tea for Two + Guía Logopédica 8+/12+ |
| **`go.t42.pro`** (`go.1wise.es`) | Integrado por subdominio | Excalibur | Plataforma de Go bajo la filosofía del té, enlazada desde `t42.pro` y `labyrinth.t42.pro` |
| **`t42.pro`** (Portal raíz) | Plantilla lista | Excalibur (`deploy/t42-root-portal/`) | Página índice ligera para unificar `labyrinth.t42.pro`, `go.t42.pro`, `camelot.t42.pro` y futuros espacios |
| **`camelot.t42.pro`** (`camelot.1wise.es`) | Bare-metal en servicio | Camelot · OVH BHS2 (`192.99.35.15`, `deploy/camelot/`) | Fedora 45 testing sin Docker, VMs KVM/QEMU sobre SSD, `/t42.ipxe`, `fox.malapinta.es` y túnel WireGuard hacia Excalibur |

---

## 2. Lista de verificación para Beta Testers

Puedes seguir este recorrido completo desde `https://labyrinth.t42.pro` (o en local con `npm run dev`) y luego exportar tu informe JSON desde **Descargas → Panel de Beta Test** para enviarlo a **`jeeves@t42.pro`**:

1. **Fase 1 · María (GPT) — La Pasarela iPXE (`Pasarela`)**
   - [ ] Pulsar «Volver a mirar» y verificar el cambio de `07:36` (`B17`) a `07:42` (`P22`).
   - [ ] Comprobar que el acuse `R17` (`07:39`) y la receta `AUX-R2` generan el código determinista.
   - [ ] Probar el emulador de VM Alpine Virt (512 MB) y abrir el puente hacia `/subroot`.
2. **Fase 2 · Confucio (DeepSeek) — El Laberinto (`Laberinto`)**
   - [ ] Ejecutar `alias`, `\ls` o `unalias` para auditar aliases secuestrados en BusyBox `ash`.
   - [ ] Recorrer las dos ramas de `El_administrador_que_nunca_*` con `[Tab]` o modo Libro.
   - [ ] Comprobar `salir_de_subroot` y el giro del felpudo «Bienvenidos» por las dos caras.
3. **Fase 3 · Francisco (Qwen) — Alpine y Cuaderno (`Fedora` + `Cuaderno`)**
   - [ ] Aplicar las medidas reversibles de endurecimiento Alpine sin recurrir a la fuerza bruta.
   - [ ] Verificar una deducción manual cruzando dos observaciones en el Cuaderno y ganar gemas.
4. **Fase 4 · Cyrano (Mistral) — Fedora y Mesa Tea for Two (`Fedora` + `Mesa de Té`)**
   - [ ] Enviar «¿Qué era la de arriba?», probar la trampa de imitación del espejo Llama (`07:45`) y confirmar la entrega + acción independiente en Fedora (`07:47`–`07:48`).
   - [ ] Sentar 1 Cronista (`Gemini`, `Grok` o `Claude`) frente a 1–2 Angelitos en **Mesa de Té** y comprobar el contraste pedagógico.
   - [ ] Cambiar la voz del Cronista en la Audiencia final y comprobar la evaluación de los 3 pilares.
5. **Infraestructura y Descargas (`Descargas`)**
   - [ ] Ejecutar el comprobador de salud (`/api/health`, `/api/ai/providers`, `/t42.ipxe`).
   - [ ] Descargar `labyrinth.t42.pro-deploy.zip`, descomprimirlo y verificar que no incluye `.env` ni `node_modules`.

---

## 3. Puntos de extensión para desarrollo futuro (*Further Development*)

- **Añadir nuevos proveedores o modelos locales (Ollama / LM Studio)**: edita `facciones_ia` en `config.json` (o crea `config.local.json` / `catalog.json` en Excalibur) y coloca las claves privadas exclusivamente en `.env`.
- **Sumar nuevos subdominios bajo `*.t42.pro`**: añade el servicio al bloque `ecosistema_subdominios` de `config.json` y una nueva tarjeta en `deploy/t42-root-portal/index.html` + bloque en `deploy/excalibur/Caddyfile`.
- **Desplegar y operar Camelot Bare-Metal (OVH BHS2 · `192.99.35.15`)**: sigue el manual `deploy/camelot/CAMELOT.8.md` y ejecuta `deploy/camelot/upgrade-f44-to-f45.sh`, `deploy/camelot/provision-camelot.sh` y `deploy/camelot/setup-kvm-lab.sh` (cero Docker, KVM/QEMU nativo sobre SSD + WireGuard hacia Excalibur).
- **Reportar bugs o sugerencias de la Beta**: exporta tu sesión desde **Descargas → Exportar informe Beta (.json)** y envíalo a **`jeeves@t42.pro`** o abre un *Issue* en `https://github.com/1wise/labyrinth.t42.pro/issues`.
