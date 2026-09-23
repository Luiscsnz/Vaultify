"""Prueba de humo del backend: recorre el flujo completo contra la API.

Requiere la API levantada. Crea y borra sus propios datos (todo con el
prefijo «Smoke»), así que no toca los registros propios.

Uso:
    python scripts/smoke_api.py
    API_URL=http://127.0.0.1:8010 python scripts/smoke_api.py
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = os.getenv("API_URL", "http://127.0.0.1:8000").rstrip("/")
failures = []
created = {"accounts": [], "transactions": [], "budgets": [], "goals": [], "recurring": [], "categories": []}


def call(method, path, body=None, expect=200):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req) as resp:
            payload = json.loads(resp.read() or b"null")
            status = resp.status
    except urllib.error.HTTPError as exc:
        payload = json.loads(exc.read() or b"null")
        status = exc.code

    ok = status == expect
    label = f"{method} {path} -> {status}"
    if not ok:
        failures.append(f"{label} (esperado {expect}): {json.dumps(payload)[:300]}")
        print(f"  FAIL {label} esperado {expect}")
    else:
        print(f"  ok   {label}")
    return payload


def wait_api():
    for _ in range(60):
        try:
            urllib.request.urlopen(BASE + "/health", timeout=3)
            return True
        except Exception:
            time.sleep(1)
    return False


if not wait_api():
    print("La API no respondió")
    sys.exit(1)

now = datetime.now(timezone.utc)
iso = lambda d: d.isoformat()

# Residuos de una corrida anterior interrumpida: el test debe ser repetible.
print("[0] Limpieza previa")
for account in call("GET", "/api/accounts?include_archived=true"):
    if account["name"].startswith("Smoke"):
        call("DELETE", f"/api/accounts/{account['id']}?force=true")
for goal in call("GET", "/api/goals?include_archived=true"):
    if goal["name"].startswith("Smoke"):
        call("DELETE", f"/api/goals/{goal['id']}")
for item in call("GET", "/api/recurring"):
    if item["name"].startswith("Smoke"):
        call("DELETE", f"/api/recurring/{item['id']}")
for category in call("GET", "/api/categories?include_archived=true"):
    if category["name"].startswith("Smoke"):
        for budget in call("GET", f"/api/budgets?year={now.year}&month={now.month}"):
            if budget["category_id"] == category["id"]:
                call("DELETE", f"/api/budgets/{budget['id']}")
        nm = now.month + 1 if now.month < 12 else 1
        ny = now.year if now.month < 12 else now.year + 1
        for budget in call("GET", f"/api/budgets?year={ny}&month={nm}"):
            if budget["category_id"] == category["id"]:
                call("DELETE", f"/api/budgets/{budget['id']}")
        call("DELETE", f"/api/categories/{category['id']}")

print("\n[1] Usuario y categorías")
me = call("GET", "/api/users/me")
user_id = me["id"]
call("POST", "/api/categories/seed-defaults", {}, expect=201)
cats = call("GET", "/api/categories")
gasto = next(c for c in cats if c["type"] == "expense" and c["name"] == "Alimentación")
ingreso = next(c for c in cats if c["type"] == "income" and c["name"] == "Salario")

print("\n[2] Cuentas")
acc1 = call("POST", "/api/accounts", {
    "name": "Smoke Nequi", "type": "bank", "initial_balance": "1000000",
    "currency": "COP", "color": "#2a78d6", "icon": "wallet"}, expect=201)
acc2 = call("POST", "/api/accounts", {
    "name": "Smoke Efectivo", "type": "cash", "initial_balance": "200000",
    "currency": "COP", "color": "#1baf7a", "icon": "banknote"}, expect=201)
created["accounts"] += [acc1["id"], acc2["id"]]
assert_balance = acc1.get("balance")
print(f"       saldo inicial cuenta 1: {assert_balance}")

print("\n[3] Validaciones de cuentas")
call("POST", "/api/accounts", {"name": "Smoke Nequi", "type": "bank"}, expect=409)
call("POST", "/api/accounts", {"name": "Mala", "type": "inexistente"}, expect=422)

print("\n[4] Movimientos")
tx_income = call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "income", "amount": "3500000",
    "category_id": ingreso["id"], "transaction_date": iso(now - timedelta(days=3)),
    "description": "Salario septiembre"}, expect=201)
tx_expense = call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "expense", "amount": "150000",
    "category_id": gasto["id"], "transaction_date": iso(now - timedelta(days=1)),
    "description": "Mercado"}, expect=201)
tx_transfer = call("POST", "/api/transactions", {
    "account_id": acc1["id"], "to_account_id": acc2["id"], "type": "transfer",
    "amount": "300000", "transaction_date": iso(now), "description": "Retiro"}, expect=201)
created["transactions"] += [tx_income["id"], tx_expense["id"], tx_transfer["id"]]

print("\n[5] Validaciones de movimientos")
call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "transfer", "amount": "100",
    "transaction_date": iso(now)}, expect=422)  # sin destino
call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "expense", "amount": "100",
    "transaction_date": iso(now)}, expect=422)  # sin categoría
call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "expense", "amount": "100",
    "category_id": ingreso["id"], "transaction_date": iso(now)}, expect=400)  # categoría de otro tipo
call("POST", "/api/transactions", {
    "account_id": acc1["id"], "to_account_id": acc1["id"], "type": "transfer",
    "amount": "100", "transaction_date": iso(now)}, expect=422)  # misma cuenta
call("POST", "/api/transactions", {
    "account_id": 999999, "type": "expense", "amount": "100",
    "category_id": gasto["id"], "transaction_date": iso(now)}, expect=404)
call("POST", "/api/transactions", {
    "account_id": acc1["id"], "type": "expense", "amount": "-50",
    "category_id": gasto["id"], "transaction_date": iso(now)}, expect=422)

print("\n[6] Saldos calculados")
accounts = call("GET", "/api/accounts")
a1 = next(a for a in accounts if a["id"] == acc1["id"])
a2 = next(a for a in accounts if a["id"] == acc2["id"])
esperado1 = 1000000 + 3500000 - 150000 - 300000
esperado2 = 200000 + 300000
print(f"       cuenta1 balance={a1['balance']} esperado={esperado1}")
print(f"       cuenta2 balance={a2['balance']} esperado={esperado2}")
if float(a1["balance"]) != esperado1:
    failures.append(f"Saldo cuenta1 {a1['balance']} != {esperado1}")
if float(a2["balance"]) != esperado2:
    failures.append(f"Saldo cuenta2 {a2['balance']} != {esperado2}")

print("\n[7] Filtros y paginación")
page = call("GET", f"/api/transactions?limit=2&offset=0&order_by=amount_desc")
print(f"       total={page['total']} items={len(page['items'])}")
call("GET", f"/api/transactions?type=transfer")
call("GET", f"/api/transactions?account_id={acc2['id']}")
call("GET", "/api/transactions?search=mercado")
call("GET", "/api/transactions?date_from=" + urllib.parse.quote(iso(now - timedelta(days=2))))

print("\n[8] Edición de movimiento")
call("PATCH", f"/api/transactions/{tx_expense['id']}", {"amount": "175000", "description": "Mercado quincenal"})
call("PATCH", f"/api/transactions/{tx_transfer['id']}", {"type": "expense"}, expect=400)  # transferencia sin categoría

print("\n[9] Presupuestos")
cat_smoke = call("POST", "/api/categories", {
    "name": "Smoke categoria gasto", "type": "expense",
    "color": "#2a78d6", "icon": "ellipsis"}, expect=201)
created["categories"].append(cat_smoke["id"])
bud = call("POST", "/api/budgets", {
    "category_id": cat_smoke["id"], "month": now.month, "year": now.year,
    "amount": "500000"}, expect=201)
created["budgets"].append(bud["id"])
print(f"       gastado={bud['spent']} restante={bud['remaining']} progreso={bud['progress']:.1f}%")
if float(bud["spent"]) != 0:
    failures.append(f"Presupuesto nuevo debería arrancar sin gasto: {bud['spent']}")
call("POST", "/api/budgets", {
    "category_id": cat_smoke["id"], "month": now.month, "year": now.year,
    "amount": "600000"}, expect=409)
call("POST", "/api/budgets", {
    "category_id": ingreso["id"], "month": now.month, "year": now.year,
    "amount": "100"}, expect=400)  # categoría de ingreso
buds = call("GET", f"/api/budgets?year={now.year}&month={now.month}")
nxt = now.month + 1 if now.month < 12 else 1
nxt_year = now.year if now.month < 12 else now.year + 1
copied = call("POST", f"/api/budgets/copy?from_year={now.year}&from_month={now.month}&to_year={nxt_year}&to_month={nxt}", {}, expect=201)
print(f"       copiados al mes siguiente: {len(copied)}")
created["budgets"] += [b["id"] for b in copied]

print("\n[10] Metas")
goal = call("POST", "/api/goals", {
    "name": "Smoke viaje", "target_amount": "5000000", "current_amount": "1000000",
    "target_date": iso(now + timedelta(days=200)), "color": "#4a3aa7", "icon": "plane"}, expect=201)
created["goals"].append(goal["id"])
print(f"       progreso={goal['progress']:.1f}% faltan={goal['remaining']} dias={goal['days_left']}")
g = call("POST", f"/api/goals/{goal['id']}/contribute", {"amount": "500000"})
print(f"       tras aporte acumulado={g['current_amount']} progreso={g['progress']:.1f}%")
call("POST", f"/api/goals/{goal['id']}/contribute", {"amount": "-99999999"}, expect=400)
call("POST", f"/api/goals/{goal['id']}/contribute", {"amount": "0"}, expect=400)

print("\n[11] Recurrentes")
rec = call("POST", "/api/recurring", {
    "name": "Smoke arriendo", "account_id": acc1["id"], "category_id": gasto["id"],
    "amount": "50000", "type": "expense", "frequency": "monthly", "interval": 1,
    "start_date": iso(now - timedelta(days=65))}, expect=201)
created["recurring"].append(rec["id"])
print(f"       vencida={rec['is_due']} proxima={rec['next_run_date']}")
run = call("POST", "/api/recurring/run", {})
print(f"       generados={run['generated']}")
created["transactions"] += run["transaction_ids"]
run2 = call("POST", "/api/recurring/run", {})
print(f"       segunda corrida (debe ser 0)={run2['generated']}")
if run2["generated"] != 0:
    failures.append(f"run idempotente falló: generó {run2['generated']}")
call("POST", "/api/recurring", {
    "name": "Mala", "account_id": acc1["id"], "category_id": gasto["id"],
    "amount": "1", "type": "transfer", "frequency": "monthly",
    "start_date": iso(now)}, expect=422)

print("\n[12] Analítica")
summary = call("GET", f"/api/analytics/summary?year={now.year}&month={now.month}")
print(f"       ingresos={summary['income']} gastos={summary['expense']} neto={summary['net']}")
print(f"       patrimonio={summary['net_worth']} tasa_ahorro={summary['savings_rate']:.1f}%")
call("GET", "/api/analytics/by-category?type=expense")
cf = call("GET", "/api/analytics/cashflow?months=6")
print(f"       cashflow puntos={len(cf)} ultimo={cf[-1]['label']}")
dash = call("GET", "/api/analytics/dashboard?months=6")
print(f"       dashboard: {len(dash['accounts'])} cuentas, {len(dash['expense_by_category'])} cat gasto, "
      f"{len(dash['budgets'])} presupuestos, {len(dash['recent_transactions'])} recientes, "
      f"{len(dash['upcoming_recurring'])} recurrentes")

print("\n[13] Borrado protegido")
call("DELETE", f"/api/accounts/{acc1['id']}", expect=409)  # tiene movimientos
call("DELETE", f"/api/categories/{gasto['id']}", expect=409)  # en uso
call("GET", "/api/accounts/999999", expect=404)

print("\n[14] Limpieza")
for rid in created["recurring"]:
    call("DELETE", f"/api/recurring/{rid}")
for tid in created["transactions"]:
    call("DELETE", f"/api/transactions/{tid}", expect=200)
for bid in created["budgets"]:
    call("DELETE", f"/api/budgets/{bid}")
for gid in created["goals"]:
    call("DELETE", f"/api/goals/{gid}")
for aid in created["accounts"]:
    call("DELETE", f"/api/accounts/{aid}?force=true")
for cid in created["categories"]:
    call("DELETE", f"/api/categories/{cid}")

print("\n" + "=" * 60)
if failures:
    print(f"FALLOS ({len(failures)}):")
    for f in failures:
        print("  -", f)
    sys.exit(1)
print("Todo el flujo del backend pasó")
