"""Puente de SOLO LECTURA entre MetaTrader 5 y el panel de patrimonio.

Lee la cuenta, las posiciones abiertas y el historial de operaciones con el paquete oficial
`MetaTrader5` y los sube a `POST /api/trading`. No puede enviar órdenes: en todo el archivo no
hay una sola llamada a `order_send` ni a `order_check`.

Uso:
    python scripts/trading-bridge.py                 # sube lo nuevo (o los últimos 90 días la 1ª vez)
    python scripts/trading-bridge.py --dias 365      # fuerza una ventana más larga
    python scripts/trading-bridge.py --dry-run       # muestra qué subiría, sin subir nada
    python scripts/trading-bridge.py --env RUTA      # otro archivo de configuración

Configuración (archivo `.trading.env` en la raíz del repo, ignorado por git):
    TRADING_INGEST_URL=https://mipatrimonio.vercel.app/api/trading
    TRADING_INGEST_TOKEN=...
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ESTADO = RAIZ / ".trading-state.json"
SOLAPE_DIAS = 3  # se relee un margen: el endpoint es idempotente por ticket

TIPOS_DEAL = {0: "buy", 1: "sell", 2: "balance", 3: "credit", 4: "charge", 5: "correction", 6: "bonus", 7: "commission"}
ENTRADAS = {0: "in", 1: "out", 2: "inout", 3: "out_by"}


def leer_config(ruta: Path) -> tuple[str, str]:
    if not ruta.exists():
        sys.exit(f"Falta el archivo de configuración: {ruta}")
    datos = {}
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        clave, valor = linea.split("=", 1)
        datos[clave.strip()] = valor.strip()
    url = datos.get("TRADING_INGEST_URL", "")
    token = datos.get("TRADING_INGEST_TOKEN", "")
    if not url or not token:
        sys.exit("El archivo de configuración necesita TRADING_INGEST_URL y TRADING_INGEST_TOKEN.")
    return url, token


def main() -> int:
    parser = argparse.ArgumentParser(description="Sube la telemetría de MetaTrader 5 (solo lectura).")
    parser.add_argument("--dias", type=int, default=None, help="ventana de historial en días")
    parser.add_argument("--dry-run", action="store_true", help="no sube nada, solo muestra")
    parser.add_argument("--env", default=str(RAIZ / ".trading.env"), help="archivo de configuración")
    args = parser.parse_args()

    url, token = leer_config(Path(args.env))

    try:
        import MetaTrader5 as mt5
    except ImportError:
        sys.exit("Falta el paquete MetaTrader5. Instálalo con: python -m pip install MetaTrader5")

    if not mt5.initialize():
        sys.exit(f"No se pudo hablar con MetaTrader 5: {mt5.last_error()}. ¿Está el terminal abierto?")

    try:
        info = mt5.account_info()
        if info is None:
            sys.exit(f"MetaTrader no devolvió la cuenta: {mt5.last_error()}")

        ahora = dt.datetime.now()
        if args.dias is not None:
            desde = ahora - dt.timedelta(days=args.dias)
        elif ESTADO.exists():
            try:
                previo = dt.datetime.fromisoformat(json.loads(ESTADO.read_text(encoding="utf-8"))["ultimo"])
                desde = previo - dt.timedelta(days=SOLAPE_DIAS)
            except Exception:
                desde = ahora - dt.timedelta(days=90)
        else:
            desde = ahora - dt.timedelta(days=90)

        posiciones = mt5.positions_get() or []
        deals = mt5.history_deals_get(desde, ahora) or []

        cuenta = {
            "login": str(info.login),
            "server": str(info.server),
            "broker": str(info.company or ""),
            "currency": str(info.currency or "USD"),
            "leverage": int(info.leverage or 0),
            "mode": "demo" if info.trade_mode == mt5.ACCOUNT_TRADE_MODE_DEMO else ("real" if info.trade_mode == mt5.ACCOUNT_TRADE_MODE_REAL else "demo"),
            "balance": float(info.balance),
            "equity": float(info.equity),
            "marginFree": float(info.margin_free),
            "openPositions": len(posiciones),
        }

        cuerpo = {
            "account": cuenta,
            "positions": [
                {
                    "positionId": int(p.ticket),
                    "symbol": p.symbol,
                    "side": "buy" if p.type == mt5.POSITION_TYPE_BUY else "sell",
                    "volume": float(p.volume),
                    "priceOpen": float(p.price_open),
                    "priceCurrent": float(p.price_current),
                    "profit": float(p.profit),
                    "swap": float(p.swap),
                    "openedAt": dt.datetime.fromtimestamp(p.time).isoformat(),
                }
                for p in posiciones
            ],
            "deals": [
                {
                    "ticket": int(d.ticket),
                    "positionId": int(d.position_id),
                    "symbol": d.symbol,
                    "type": TIPOS_DEAL.get(int(d.type), str(d.type)),
                    "entry": ENTRADAS.get(int(d.entry), str(d.entry)),
                    "volume": float(d.volume),
                    "price": float(d.price),
                    "profit": float(d.profit),
                    "commission": float(d.commission),
                    "swap": float(d.swap),
                    "fee": float(d.fee),
                    "time": dt.datetime.fromtimestamp(d.time).isoformat(),
                    "comment": d.comment or "",
                }
                for d in deals
            ],
        }

        print(f"cuenta {cuenta['login']} ({cuenta['mode']}) · balance {cuenta['balance']:.2f} · equity {cuenta['equity']:.2f}")
        print(f"posiciones abiertas: {len(cuerpo['positions'])} · deals desde {desde.date()}: {len(cuerpo['deals'])}")

        if args.dry_run:
            print("dry-run: no se subió nada.")
            return 0

        peticion = urllib.request.Request(
            url,
            data=json.dumps(cuerpo).encode("utf-8"),
            headers={"content-type": "application/json; charset=utf-8", "x-ingest-token": token},
            method="POST",
        )
        try:
            with urllib.request.urlopen(peticion, timeout=60) as respuesta:
                resultado = json.loads(respuesta.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detalle = error.read().decode("utf-8", errors="replace")[:300]
            sys.exit(f"El servidor rechazó la subida ({error.code}): {detalle}")
        except urllib.error.URLError as error:
            sys.exit(f"No se pudo llegar al servidor: {error.reason}")

        ESTADO.write_text(json.dumps({"ultimo": ahora.isoformat()}), encoding="utf-8")
        print(f"subido ✓ deals guardados: {resultado.get('recibido', {}).get('dealsGuardados', 0)} · posiciones: {len(resultado.get('positions', []))}")
        return 0
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    raise SystemExit(main())
