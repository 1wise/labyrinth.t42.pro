# Contrato Go + Poda por chat con Miniyo.v2

## Semáforo
- Verde (< 0.60): ramificación libre
- Ámbar (0.60–0.84): solo permutar rutas existentes
- Rojo (≥ 0.85): requiere chat con Miniyo.v2 para podar

## Flujo de poda
1. Miniyo abre el chat cuando el semáforo es rojo.
2. El jugador indica criterio (ej. “las que no tienen recibo”).
3. Miniyo propone lista concreta y pide confirmación.
4. Solo tras confirmación se marcan ramas como podadas y se liberan intersecciones.

## Protección
- Nunca se podan nodos con recibo consolidado ni retorno válido a la raíz.
- La poda es reversible solo con reorganización explícita (si queda presupuesto).

Implementación base: `src/story/goBoard.ts`  
Árbol de ejemplo: `ntp-flood-embebido`

Timestamp: 2026-12-20 | Version: 2.9.2
