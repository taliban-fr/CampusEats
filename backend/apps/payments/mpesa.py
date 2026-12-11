import base64
import logging

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

logger = logging.getLogger(__name__)

BASE_URLS = {
    "sandbox": "https://sandbox.safaricom.co.ke",
    "production": "https://api.safaricom.co.ke",
}
TIMEOUT = 20          # seconds


class MpesaError(Exception):
    """M-Pesa could not be reached, or it rejected the request."""


def _base_url():
    return BASE_URLS.get(settings.MPESA_ENV, BASE_URLS["sandbox"])


def _require_config():
    missing = [
        name for name in ("MPESA_CONSUMER_KEY", "MPESA_CONSUMER_SECRET", "MPESA_SHORTCODE", "MPESA_PASSKEY")
        if not getattr(settings, name, "")
    ]
    if missing:
        raise MpesaError(f"M-Pesa is not configured (missing {', '.join(missing)}).")


def _timestamp():
    return timezone.localtime().strftime("%Y%m%d%H%M%S")


def _password(timestamp):
    raw = f"{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}"
    return base64.b64encode(raw.encode()).decode()


def get_access_token():
    token = cache.get("mpesa_access_token")
    if token:
        return token
    _require_config()
    try:
        response = requests.get(
            f"{_base_url()}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
            timeout=TIMEOUT,
        )
        response.raise_for_status()
        token = response.json()["access_token"]
    except (requests.RequestException, KeyError, ValueError) as exc:
        raise MpesaError("Could not get an M-Pesa access token. Check the consumer key and secret.") from exc
    cache.set("mpesa_access_token", token, 3000)       # tokens last about an hour
    return token


def _post(path, payload):
    headers = {"Authorization": f"Bearer {get_access_token()}"}
    try:
        response = requests.post(f"{_base_url()}{path}", json=payload, headers=headers, timeout=TIMEOUT)
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise MpesaError("M-Pesa did not respond.") from exc
    return response.status_code, data


def stk_push(*, phone, amount, reference, description, callback_url):
    """Ask M-Pesa to show a payment prompt on the customer's phone."""
    timestamp = _timestamp()
    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": _password(timestamp),
        "Timestamp": timestamp,
        "TransactionType": "CustomerPayBillOnline",
        "Amount": int(amount),                 # whole shillings only
        "PartyA": phone,
        "PartyB": settings.MPESA_SHORTCODE,
        "PhoneNumber": phone,
        "CallBackURL": callback_url,
        "AccountReference": reference[:12],
        "TransactionDesc": description[:13],
    }
    status, data = _post("/mpesa/stkpush/v1/processrequest", payload)
    if status != 200 or str(data.get("ResponseCode")) != "0":
        message = data.get("errorMessage") or data.get("ResponseDescription") or "M-Pesa rejected the request."
        raise MpesaError(message)
    return data


def stk_query(checkout_request_id):
    """Ask M-Pesa what happened to a request. Returns (outcome, result_code, description)
    where outcome is "success", "failed" or "pending"."""
    timestamp = _timestamp()
    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": _password(timestamp),
        "Timestamp": timestamp,
        "CheckoutRequestID": checkout_request_id,
    }
    _, data = _post("/mpesa/stkpushquery/v1/query", payload)
    if data.get("errorCode") == "500.001.1001":       # "the transaction is being processed"
        return "pending", None, data.get("errorMessage", "")
    if "ResultCode" in data:
        code = int(data["ResultCode"])
        desc = data.get("ResultDesc", "")
        if code == 0:
            return "success", 0, desc
        if "still under processing" in desc.lower() or "being processed" in desc.lower():
            return "pending", None, desc
        return "failed", code, desc
    raise MpesaError(data.get("errorMessage") or "Unexpected answer from M-Pesa.")