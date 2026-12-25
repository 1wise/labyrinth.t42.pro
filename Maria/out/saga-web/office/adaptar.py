#!/usr/bin/env python3
# Timestamp: 2026-12-21 | Version: 1.1.0 | Author & Credits: https://www.alawise.es/1-s
"""Export a dated snapshot of approved editorial tags. No network or packages."""
import argparse
import csv
import datetime as dt
import json
from pathlib import Path
import re
import sqlite3

cols = ['id', 'fecha', 'tema', 'prioridad']
temas = {'tiempo', 'mensajes', 'integridad', 'acceso', 'cambio', 'continuidad'}
niveles = {'baja', 'media', 'alta', 'critica'}


def filas(ruta):
    # Read a local, curated export. Never query production logs or enumerate tables.
    if ruta.suffix.lower() == '.csv':
        with ruta.open(encoding='utf-8-sig', newline='') as f:
            lector = csv.reader(f, strict=True)
            if next(lector, None) != cols:
                raise ValueError('Cabecera esperada: ' + ','.join(cols))
            yield from lector
        return
    if ruta.suffix.lower() not in ('.sqlite', '.sqlite3', '.db'):
        raise ValueError('Seleccionar CSV o SQLite.')
    db = sqlite3.connect(ruta.resolve().as_uri() + '?mode=ro', uri=True)
    try:
        db.execute('PRAGMA trusted_schema=OFF')
        db.execute('PRAGMA query_only=ON')
        if db.execute("SELECT type FROM sqlite_master WHERE name='avisos_t42'").fetchone() != ('table',):
            raise ValueError('Se necesita la tabla de publicación avisos_t42.')
        yield from db.execute('SELECT id, fecha, tema, prioridad FROM avisos_t42 LIMIT 3001')
    finally:
        db.close()


def preparar(perfil, ruta):
    cfg = json.loads(perfil.read_text(encoding='utf-8'))
    if not isinstance(cfg, dict) or set(cfg) != {'formato','id','nombre','territorio','revision','uso','licencia'}:
        raise ValueError('Revisar los campos del perfil.')
    if cfg['formato'] != 't42-central-v1' or cfg['uso'] not in ('propia','autorizada','consulta'):
        raise ValueError('Revisar el formato y la modalidad de uso.')
    if type(cfg['revision']) is not int or cfg['revision'] < 1:
        raise ValueError('Revisión inválida.')
    if not all(isinstance(v,str) and v.strip() for k,v in cfg.items() if k!='revision'):
        raise ValueError('Faltan datos de procedencia.')
    if not re.fullmatch('[a-z][a-z0-9-]{1,39}',cfg['id']) or cfg['id']=='t42' or not re.fullmatch('[A-Z]{2}',cfg['territorio']):
        raise ValueError('Central o territorio inválido.')
    if cfg['id']=='ccn-es' or re.search(r'\bccn\b', cfg['nombre'], re.I):
        if cfg['uso']=='propia' or (cfg['id'],cfg['nombre'],cfg['territorio'])!=('ccn-es','CCN-CERT','ES'):
            raise ValueError('Revisar procedencia CCN-CERT.')
    if cfg['uso']=='autorizada' and re.search(r'pendiente|consulta|ejemplo|sin permiso|completar|sin confirmar', cfg['licencia'], re.I):
        raise ValueError('Falta la referencia al permiso de adaptación.')
    ids, avisos = set(), []
    for i, fila in enumerate(filas(ruta),1):
        if i>3000 or len(fila)!=4 or not all(isinstance(v,str) for v in fila):
            raise ValueError(f'Revisar la fila {i}. Máximo de 3000 fichas.')
        cod, fecha, tema, nivel = fila
        if cod in ids or not re.fullmatch('[A-Z0-9][A-Z0-9 /._-]{0,39}',cod) or cod!=cod.strip():
            raise ValueError(f'Código repetido o incorrecto en fila {i}.')
        if dt.date.fromisoformat(fecha).isoformat()!=fecha or tema not in temas or nivel not in niveles:
            raise ValueError(f'Fecha, tema o prioridad incorrectos en fila {i}.')
        ids.add(cod)
        avisos.append(dict(zip(cols,fila)))
    if not avisos and cfg['uso']!='consulta':
        raise ValueError('Central sin fichas.')
    cfg['avisos']=sorted(avisos,key=lambda a:a['id'])
    return cfg


if __name__=='__main__':
    cmd=argparse.ArgumentParser(description='Crear una central local para Mama Office.')
    for k in ('perfil','origen','salida'):
        cmd.add_argument(k,type=Path)
    arg=cmd.parse_args()
    try:
        datos=preparar(arg.perfil,arg.origen)
        # Never overwrite prior snapshots or inputs.
        with arg.salida.open('x',encoding='utf-8') as f:
            json.dump(datos,f,ensure_ascii=False,indent=2)
            f.write('\n')
        print(f"{len(datos['avisos'])} fichas. Revisar la importación en Mama Office.")
    except (ValueError,OSError,sqlite3.Error,csv.Error) as err:
        cmd.error(str(err))
