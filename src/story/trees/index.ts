/*
 * Timestamp: 2026-12-20
 * Version: 2.9.2
 * Central registry of available script trees
 * Author and Credits: https://www.alawise.es/1-s
 */

import darElPie from './dar-el-pie.tree.json';
import ntpFlood from './ntp-flood-embebido.tree.json';
import type { T42ArbGui } from './schema';

export const arboles: Record<string, T42ArbGui> = {
  'dar-el-pie': darElPie as T42ArbGui,
  'ntp-flood-embebido': ntpFlood as T42ArbGui,
};

export function obtenerArbol(tr_id: string): T42ArbGui | undefined {
  return arboles[tr_id];
}
