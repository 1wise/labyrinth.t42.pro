# RAG Completo · Mariane (Gemma 3 12B · Motor de Historias)

Esta carpeta (se conserva la ruta histórica `rag/qwen/` por compatibilidad en disco con Excalibur) alimenta el **RAG completo exclusivo de Mariane (`local_gemma`, Gemma 3 12B en `127.0.10.1:17001`)**, configurada como **Motor de Historias** de `labyrinth.t42.pro`. El antiguo puerto `:17002` está apagado y retirado.

## Cómo ampliar el RAG de Mariane en Excalibur

1. Añade o edita cualquier archivo `.md`, `.txt` o `.json` dentro de esta carpeta (también se admiten subcarpetas):
   - En Excalibur: `/opt/labyrinth.t42.pro/rag/qwen/` (o la ruta configurada en `MARIANE_RAG_DIR`)
2. **Recarga automática en caliente (hot-reload):** el servidor detecta los cambios de fecha (`mtime`) y recarga los fragmentos automáticamente sin necesidad de recompilar ni reiniciar `t42-lsdlaberinto`.
3. **Estructura recomendada en Markdown:** divide tus documentos con encabezados `##` o `###` temáticos (p. ej. `## Personajes`, `## Reglas del Laberinto`, `## Perfil Sistemas`). Cada sección se indexa como un fragmento independiente y se selecciona según la sala (`cwd`), perfil activo, nivel de delirio y última jugada.

## Diferencia con el resto de motores

- **Mariane (`local_gemma` `:17001` · `rag/qwen/`)**: presupuesto ampliado (`storyMaxChunks: 6`, `storyMaxChars: 3200`) para construir la historia, la voz narrativa y la recreación de **La Pasarela**.
- **Resto de la tríada — Miniyo.v2 (`local_deepseek` `:17003`) y Puck (`local_gpt_oss` `:17005`) (`rag/otros/`)**: presupuesto compacto (`otrosMaxChunks: 2`, `otrosMaxChars: 850`) con hechos mínimos para mantener consistencia sin igualar la profundidad narrativa de Mariane.

## Comprobar estado del RAG en vivo

```bash
curl -s http://127.0.10.1:3000/api/rag/status | jq
```
