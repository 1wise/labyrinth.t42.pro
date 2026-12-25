# **T42 · Mama Office & Early Warning System**

**Informe de actualización para La saga del Laberinto**

| Referencia              | Valor                    |
| ----------------------- | ------------------------ |
| Fecha                   | 25 de diciembre de 2026  |
| Edición propuesta       | Mama Office 1.2          |
| Proyecto                | T42 · OpenMinds · 1wise  |
| Infraestructura         | Excalibur                |
| Idioma principal        | Castellano               |
| Coordinación narrativa  | María                    |
| Coordinación técnica    | Ei                       |
| Inteligencia de fuentes | Avatar                   |
| Motor literario         | Puck                     |
| Estado                  | Propuesta de integración |

## **1. Principio de la actualización**

Mama Office debe evolucionar de una biblioteca de aventuras a un **despacho permanente de generación, clasificación y conservación de casos de seguridad**.

La finalidad es transformar el conocimiento técnico sobre riesgos, alertas e incidentes en experiencias literarias jugables, sin perder el rigor de las fuentes originales.

El sistema debe permitir que cualquier instalación de T42 configure su propia central de alertas, de acuerdo con su jurisdicción, idioma, licencias y necesidades formativas.

La central española de referencia será el CCN-CERT, siempre dentro de las condiciones de reutilización autorizadas.

El despacho convierte conocimientos técnicos legítimamente utilizables en situaciones ficticias de observación, contraste, defensa y rectificación.

## **2. Filosofía institucional: economía de los recursos de control**

La correspondencia institucional mediante dominios propios introduce una cuestión especialmente interesante para la formación de los angelitos.

Una organización que mantiene una identidad técnica estable facilita determinadas comprobaciones de procedencia y continuidad. Esto permite dedicar más recursos a investigar las excepciones y menos a repetir verificaciones administrativas.

El principio que debe incorporarse a T42 es:

> La finalidad de un buen sistema de control no es multiplicar los controles, sino reducir la necesidad de repetirlos sin perder capacidad de verificación.

La confianza no debe confundirse con la ausencia de vigilancia.

Un dominio autenticado acredita determinados aspectos técnicos de la comunicación, pero no garantiza que su contenido sea verdadero ni que el remitente tenga autoridad para cualquier actuación.

Este será uno de los fundamentos de la Guardia de los Angelitos.

## **3. Arquitectura general del ecosistema**

**Centrales de alertas**

CCN-CERT · ANC Andorra · CERT locales · Fuentes propias

**Avatar · Ingesta y procedencia**

Fuentes, licencias, revisiones y clasificación

**Mama Office**

Biblioteca · Central · Expedientes · Motor de autoría

**IA-less**

Motor determinista local

**Puck**

Generación literaria GPT

**Biblioteca de mundos jugables**

Fox · Labyrinth · Angelitos

**Archivo de partidas**

Libros originales · JSON portátil · Nuevos expedientes

El circuito debe permitir que los casos generados durante las partidas vuelvan a Mama Office como nuevas obras, previa validación y eliminación de cualquier dato personal.

## **4. Mama Office: organización del despacho**

## **Mama Office**

Despacho de historias, alertas y expedientes

**Central de alertas**

Fuentes, actualizaciones y avisos técnicos.

**Biblioteca**

Colección de historias disponibles sin IA.

**Escritorio de Puck**

Creación de nuevos mundos literarios.

**Expedientes**

Casos originales y partidas derivadas.

**Guardia de los Angelitos**

Clasificación, contraste y respuesta.

**Licencias y procedencia**

Autorizaciones y condiciones de reutilización.

**Configuración local**

Centrales, modelos, idiomas y adaptadores.

La interfaz conservará la estética de época de T42: despacho victoriano, archivos, tinta, sellos de correspondencia, madera y grabados.

No se modificará la estética ni la mecánica original de Fox and Hounds.

## **5. Central de alertas configurable**

La instalación no debe depender exclusivamente de una organización nacional.

| Central        | Jurisdicción   | Idioma       |
| -------------- | -------------- | ------------ |
| CCN-CERT       | España         | Castellano   |
| ANC / CSIRT    | Andorra        | Catalán      |
| CERT-FR        | Francia        | Francés      |
| CERT-EU        | Unión Europea  | Inglés       |
| CISA           | Estados Unidos | Inglés       |
| Central propia | Configurable   | Configurable |

Cada fuente tendrá un adaptador independiente. Su inclusión en el catálogo no implica automáticamente autorización para reproducir o transformar sus publicaciones.

### **Formato normalizado de alertas (propuesta futura)**

El importador actual utiliza `t42-central-v1` con fichas locales. Este contrato futuro no puede importarse directamente.

```
{
  "schema": "t42.alert.v1",
  "alertId": "LOCAL-2026-001",
  "sourceId": "local",
  "jurisdiction": "AD",
  "language": "es",
  "publishedAt": "2026-12-25",
  "revision": 1,
  "category": "availability",
  "severity": "high",
  "title": "Interrupcion de servicio",
  "sourceUrl": null,
  "license": {
    "status": "original",
    "transform": true,
    "redistribute": true
  },
  "fictional": true
}
```

Este ejemplo contiene exclusivamente datos ficticios.

Los adaptadores podrán importar JSON, CSV y SQLite. Posteriormente podrán añadirse RSS, APIs autorizadas y formatos de intercambio como STIX/TAXII.

La actualización de una central no deberá modificar retroactivamente los libros que ya pertenecen a los jugadores.

## **6. Clasificación de las alertas**

El sistema mantendrá dos indicadores completamente independientes.

**A. Prioridad técnica del aviso**

Baja

Seguimiento

Media

Contraste

Alta

Atención prioritaria

Crítica

Respuesta urgente

**B. Saturación narrativa de /subroot**

Verde

La Finca

Ámbar

La Linde

Rojo

El Bosque Encantado

La escala de prioridad anterior es una propuesta de normalización interna, no una reproducción de la clasificación oficial de un CERT concreto.

Una alerta crítica no implica necesariamente una partida difícil, ni una saturación elevada significa que exista un incidente real.

Esta separación es esencial para enseñar proporcionalidad.

## **7. La Guardia de los Angelitos**

Los angelitos constituyen una pequeña estructura de vigilancia, investigación y respuesta dentro del universo literario.

Su función es aprender a administrar recursos limitados.

| Angelito  | Competencia  | Responsabilidad                        |
| --------- | ------------ | -------------------------------------- |
| María     | Protocolo    | Procedencia, identidad y autoridad     |
| Confucio  | Datos        | Cronología y contraste                 |
| Francisco | Sistemas     | Intervención proporcional y reversible |
| Cyrano    | Comunicación | Confirmación y cierre del incidente    |

El reparto anterior se conserva como propuesta narrativa de trabajo.

Los angelitos deben aprender a distinguir entre recibir una alerta, verificarla, determinar si afecta a su entorno y confirmar que una actuación ha resuelto el problema.

La respuesta automática no será siempre la respuesta correcta.

## **8. Motor generador de historias**

Cada alerta autorizada podrá convertirse en múltiples historias independientes.

La transformación se realizará en cinco capas:

### **01**

**Fundamento técnico**

Qué riesgo existe y qué conocimiento se quiere transmitir.

### **02**

**Transposición literaria**

Convertir el riesgo en una situación ficticia de época.

### **03**

**Árbol de investigación**

Cuatro ramas, pruebas, contradicciones y vías de rectificación.

### **04**

**Mundo jugable**

Escenas, diálogos, ilustraciones y reglas deterministas.

### **05**

**Libro del jugador**

Relato original construido a partir de las decisiones tomadas.

### **Ejemplos de transformación**

| Fundamento técnico               | Argumento literario                |
| -------------------------------- | ---------------------------------- |
| Suplantación de identidad        | El sello del embajador             |
| Duplicación de alertas           | La campana que no sonó             |
| Alteración de registros          | El reloj del notario               |
| Pérdida de disponibilidad        | El puente levadizo                 |
| Exceso de permisos               | El mayordomo de las cien llaves    |
| Procedencia de una actualización | El impresor de los dos escudos     |
| Error de sincronización          | El domingo de sesenta y un minutos |
| Agotamiento de recursos          | El jardín de las puertas infinitas |

Los títulos nuevos son propuestas de autoría, no expedientes que consten ya implementados.

## **9. Las cuatro ramas fundamentales**

Todo expediente deberá conservar la estructura de competencias acordada para T42.

Las cuatro ramas constituyen cuatro perspectivas sobre un mismo problema.

El informe de coordinación establece las claves `data`, `sys`, `monitor` y `risk_analysis` para los árboles narrativos. Deben conservarse en el contrato técnico. 


## **10. Continuidad entre Fox y Labyrinth**

### **Fase 1 · Fox and Hounds**

Se conservan sin cambios los archivos de juego presentes en el Site. El repositorio `1wise/fox.t42.pro` es la referencia original.

La instrumentación adicional comprende el tiempo activo, la primera respuesta, las revisitas, Ausencia, marcha atrás, faltas de defensa y Perfect Round.

El jugador obtiene su libro y una ficha de continuidad.

### **Fase 2 · Labyrinth**

Puck recibe la ficha y reconstruye el mundo a partir de lo que el jugador realmente hizo y vio.

Miniyo.v2 reorganiza el laberinto. Mariane proporciona contraste y reconocimiento.

El tablero de Go representa la ocupación de `/subroot`, no sustituye al Fox and Hounds.

La secuencia Gentoo → Alpine → AlaWise conserva su función original: posibilidad técnica, investigación de lo ocurrido y capacidad de rectificación.

### **Guardia de los Angelitos**

Los expedientes de Mama Office proporcionan nuevas situaciones de investigación y vigilancia, sin imponer una historia única a todos los jugadores.

## **11. Reparto de los motores en Excalibur**

Según el informe técnico de coordinación del 20 de diciembre:

| Personaje    | Motor                       | Endpoint local     |
| ------------ | --------------------------- | ------------------ |
| Mariane      | Gemma 3 12B                 | `endpoint local configurable` |
| Miniyo.v2    | DeepSeek R1 Distill Qwen 7B | `endpoint local configurable` |
| Puck         | GPT-OSS 20B                 | `endpoint local configurable` |
| Motor visual | DreamShaper 8               | `endpoint local configurable`  |

Puck mantiene la impronta literaria de Shakespeare y Arsène Lupin. Mariane realiza el contraste y Miniyo.v2 gobierna el espejo. El motor visual debe conservar la estética de época y evitar bloquear el desarrollo de la partida. 


Los endpoints corresponden al informe de referencia del 20 de diciembre. Su disponibilidad está pendiente de verificación. El navegador no intenta conectarse a ellos.

### **Modos de funcionamiento**

| Capacidad                    | IA-less      | IA local   | Insert Coin     |
| ---------------------------- | ------------ | ---------- | --------------- |
| Jugar expedientes            | Sí           | Sí         | Sí              |
| Generar variaciones          | Reglas       | LLM        | LLM externo     |
| Narración original           | Combinatoria | Generativa | Generativa      |
| Exportar libros              | Sí           | Sí         | Sí              |
| Conexión externa obligatoria | No           | No         | Sí              |
| Cuenta obligatoria           | No           | No         | Según proveedor |

Ningún modelo podrá alterar por sí mismo las pruebas aceptadas, las reglas de victoria o las mediciones.

## **12. Correspondencia institucional de T42**

Se propone establecer en Excalibur una infraestructura de correo propia para mantener la identidad institucional del proyecto.

| Dirección propuesta  | Función                        |
| -------------------- | ------------------------------ |
| `gabinete@t42.pro`   | Correspondencia institucional  |
| `mama@t42.pro`       | Despacho literario y licencias |
| `security@t42.pro`   | Alertas y seguridad            |
| `postmaster@t42.pro` | Administración SMTP            |
| `abuse@t42.pro`      | Notificaciones de abuso        |

### **Arquitectura propuesta**

```
mail.t42.pro
|
+-- SMTP / Postfix
+-- Submission / TLS
+-- IMAP / Dovecot
+-- DKIM signing
+-- SPF / DMARC
+-- DNS / MX / PTR
+-- Spam filtering
+-- Institutional correspondence
```

Antes de instalar servicios, deberá verificarse la infraestructura de correo existente, la disponibilidad del puerto 25, el PTR de OVH y la reputación de la IP.

La autorización del CCN se archivará como correspondencia institucional vinculada a la central de alertas.

La exigencia concreta de disponer de infraestructura SMTP propia por parte del CCN sigue pendiente de confirmación documental. Se adopta como decisión organizativa de T42. El requisito legal sigue pendiente de acreditación.

## **13. Licencias y soberanía local**

Mama Office debe separar cuatro elementos:

| Elemento                    | Régimen                             |
| --------------------------- | ----------------------------------- |
| Publicación oficial         | Condiciones de la fuente            |
| Ficha técnica               | Permisos y procedencia documentados |
| Historia literaria original | Licencia elegida por T42            |
| Libro del jugador           | Exportación y control del jugador   |

Como propuesta, las obras literarias originales podrán distribuirse bajo **CC BY-SA 4.0**, siempre que los derechos de los materiales incorporados lo permitan.

El código tendrá su licencia de software correspondiente, que deberá respetar la del repositorio existente.

Mientras no exista autorización suficiente para transformar las publicaciones del CCN, la central permanecerá en modo consulta y el generador utilizará fichas ficticias propias o fuentes con permisos adecuados.

El sistema no debe presentar una colaboración, certificación o aprobación institucional que no exista.

## **14. Colección inicial de Mama Office**

**Tomo I · El curso de las cosas perdidas**

| Expediente | Título                             |
| ---------- | ---------------------------------- |
| 001        | El Sello de Latón en /subroot      |
| 002        | La falta de ortografía             |
| 003        | El domingo de sesenta y un minutos |
| 004        | La voz del queso                   |
| 005        | La casa de los timbres             |
| 006        | El traje del domingo               |
| 007        | El invernadero de nieve            |
| 008        | El ascensor de las cartas          |
| 009        | El pasaporte del bosque            |
| 010        | La campana que no sonó             |

Esta colección constituye la semilla del funcionamiento IA-less.

Las futuras partidas podrán producir nuevas obras, pero deberá distinguirse siempre el expediente original de sus recorridos y de los casos derivados.

La originalidad generativa no puede garantizarse indefinidamente mediante un motor combinatorio finito. Por ello, la biblioteca deberá crecer con nuevas aportaciones de autor y casos generados por Puck.

## **15. Reparto del trabajo**

| Responsable | Entrega                                           |
| ----------- | ------------------------------------------------- |
| María       | Historias, árboles, protocolo y licencias         |
| Ei          | Motor, pasarela, validación y persistencia        |
| Avatar      | Ingesta, clasificación y actualización de fuentes |
| Puck        | Generación literaria y construcción de mundos     |
| Mariane     | Contraste, alerta temprana y acompañamiento       |
| Miniyo.v2   | Reorganización, ecos y presión narrativa          |

María y Avatar mantendrán el catálogo de casos. Ei garantizará que puedan ejecutarse bajo el mismo contrato, independientemente de la central o del modelo elegido.

## **16. Pruebas de aceptación para la próxima edición**

### **Control de actualización**


Conservar la portada y las rutas actuales del Site.

Mantener intacta la mecánica Fox and Hounds.

Abrir Mama Office desde la navegación principal.

Importar una central local desde JSON, CSV y SQLite.

Validar procedencia y permisos antes de generar casos.

Jugar un expediente completo sin IA ni conexión.

Generar un nuevo caso con Puck mediante GPT local.

Exportar e importar el mismo libro sin perder evidencias.

Actualizar una central sin modificar partidas anteriores.

Distinguir gravedad técnica y saturación de /subroot.

Impedir que dos ecos del mismo origen cuenten como dos pruebas.

Conservar Perfect Round independientemente del tiempo empleado.

No transmitir datos personales ni claves de API.

Verificar la continuidad Fox → Labyrinth → Angelitos.

Preparar la correspondencia institucional y el registro de autorizaciones.



## **17. Horizonte de desarrollo**

La arquitectura debe concebirse para sobrevivir a los modelos actuales, a los proveedores y a las tecnologías de generación literaria.

| Horizonte | Objetivo                                           |
| --------- | -------------------------------------------------- |
| 1 año     | Consolidar el motor y la biblioteca de expedientes |
| 10 años   | Red de centrales y bibliotecas interoperables      |
| 20 años   | Corpus multilingüe de formación y seguridad        |
| 50 años   | Conservación de los formatos y obras literarias    |
| 100 años  | Patrimonio educativo independiente del proveedor   |

La unidad fundamental de conservación no será la sesión de un chatbot, sino el libro, sus pruebas, su procedencia y las reglas que permiten volver a jugarlo.

## **18. Instrucción de actualización para el Site**

Actualizar **La saga del Laberinto** incorporando Mama Office como despacho permanente de historias, casos y alertas.

Conservar la estética existente, el Fox and Hounds original, el funcionamiento IA-less y la arquitectura de Ei.

Añadir la central configurable, el registro de licencias, el generador local de historias, la integración de Puck y el archivo acumulativo de partidas.

No activar fuentes externas automáticamente. No publicar todavía ni modificar Excalibur o GitHub sin autorización.

**Estado de esta edición:** el Site incorpora el informe, la biblioteca, la central local 1.1 y el directorio editorial. La conexión con Puck GPT, la ingesta externa en directo, la pasarela de Excalibur y la instalación del correo siguen pendientes. La versión se guarda sin publicación.

> **AlaWise — Otra forma de decir cautela.**
>
> El conocimiento permite reconocer el peligro. La cautela permite administrar los recursos necesarios para afrontarlo.