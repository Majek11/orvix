"""A local stand-in for the Paystack API, for browser tests only (never point production at it).

Implements the calls Orvix makes, plus a checkout page: opening the authorization_url marks the
transaction paid, sends Orvix a signed charge.success webhook (like Paystack does) and redirects the
browser to the callback URL with ?reference=..., like the real checkout.

Usage: python3 scripts/e2e/fake_paystack.py <port> <secret_key> <orvix_api_base>
  e.g. python3 scripts/e2e/fake_paystack.py 18099 sk_test_fake http://localhost:8080
Run the API with PAYSTACK_SECRET_KEY=<secret_key> and orvix.billing.paystack.base-url=http://127.0.0.1:<port>.
"""
import hashlib, hmac, json, sys, threading, urllib.request
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

PORT, SECRET, API = int(sys.argv[1]), sys.argv[2], sys.argv[3].rstrip("/")
customers, transactions, inits, refunds, subaccounts = {}, {}, {}, [], []
lock = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat()


def send_webhook(event):
    body = json.dumps(event).encode()
    sig = hmac.new(SECRET.encode(), body, hashlib.sha512).hexdigest()
    req = urllib.request.Request(API + "/api/v1/billing/paystack/webhook", data=body, method="POST",
                                 headers={"Content-Type": "application/json", "x-paystack-signature": sig})
    try:
        urllib.request.urlopen(req).read()
    except Exception as e:  # noqa: BLE001 - test helper; the browser path still verifies
        print("webhook failed:", e, flush=True)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, data=None, message="ok"):
        body = json.dumps({"status": code < 300, "message": message, "data": data}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        if self.headers.get("Authorization") != "Bearer " + SECRET:
            self.reply(401, None, "Invalid key")
            return False
        return True

    def do_GET(self):
        path = urlparse(self.path).path
        if path.startswith("/checkout/"):
            ref = path.split("/")[2]
            with lock:
                t = transactions[ref]
                t["status"], t["paid_at"] = "success", now()
            threading.Thread(target=send_webhook, args=({"event": "charge.success", "data": {"reference": ref}},)).start()
            self.send_response(302)
            self.send_header("Location", inits[ref]["callback_url"] + f"?trxref={ref}&reference={ref}")
            self.end_headers()
            return
        if not self.authorized():
            return
        if path.startswith("/transaction/verify/"):
            t = transactions.get(path.rsplit("/", 1)[1])
            return self.reply(200, t) if t else self.reply(404, None, "Transaction reference not found")
        if path == "/plan":
            return self.reply(200, [])
        if path == "/bank":
            return self.reply(200, [{"name": "Guaranty Trust Bank", "code": "058", "active": True},
                                    {"name": "Access Bank", "code": "044", "active": True}])
        if path == "/bank/resolve":
            return self.reply(200, {"account_name": "BOLA ADEYEMI", "account_number": "0123456789"})
        if path == "/_refunds":  # test helper
            return self.reply(200, refunds)
        self.reply(404, None, "Not found")

    def do_POST(self):
        if not self.authorized():
            return
        path = urlparse(self.path).path
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        if path == "/customer":
            with lock:
                code = customers.setdefault(body["email"], f"CUS_{len(customers) + 1}")
            return self.reply(200, {"customer_code": code})
        if path == "/subaccount":
            with lock:
                subaccounts.append(body)
                code = f"ACCT_{len(subaccounts)}"
            return self.reply(200, {"subaccount_code": code, "settlement_bank": "Guaranty Trust Bank"})
        if path == "/refund":
            with lock:
                refunds.append(body["transaction"])
            return self.reply(200, {"status": "pending"})
        if path == "/transaction/initialize":
            ref = body["reference"]
            with lock:
                inits[ref] = body
                transactions[ref] = {
                    "reference": ref, "status": "abandoned", "amount": body["amount"], "currency": body["currency"],
                    "customer": {"customer_code": customers.get(body["email"]), "email": body["email"]},
                    "plan": {"plan_code": body.get("plan")} if body.get("plan") else None,
                    "metadata": body.get("metadata", {}), "paid_at": None,
                    "subaccount": body.get("subaccount"), "transaction_charge": body.get("transaction_charge"),
                }
            return self.reply(200, {"authorization_url": f"http://127.0.0.1:{PORT}/checkout/{ref}", "reference": ref})
        self.reply(404, None, "Not found")


print(f"fake Paystack on :{PORT}", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
