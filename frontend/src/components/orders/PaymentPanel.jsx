import { useCallback, useEffect, useState } from "react";
import Field from "../common/Field";
import { errorMessage, getPaymentStatus, initiatePayment } from "../../services/api";
import { formatKSh, toCents } from "../../utils/money";

const POLL_MS = 4000;
const GIVE_UP_MS = 3 * 60 * 1000;

function isStillProcessing(text = "") {
  return /still under processing|in progress|request is being processed/i.test(text);
}

function friendlyError(text = "") {
  if (/cancel/i.test(text)) return "You cancelled the M-Pesa prompt. You can try again whenever you're ready.";
  if (/timeout|ds timeout/i.test(text)) return "The prompt timed out before a PIN was entered. Send a new request to try again.";
  if (/insufficient/i.test(text)) return "Insufficient M-Pesa balance for this order.";
  if (/wrong pin|invalid.*pin/i.test(text)) return "Incorrect M-Pesa PIN entered. Try again carefully.";
  return text || "The payment was not completed.";
}

export default function PaymentPanel({ order, onPaid }) {
  const pending = order.payment?.status === "pending";
  const [phone, setPhone] = useState(order.contact_phone || "");
  const [paymentId, setPaymentId] = useState(pending ? order.payment.id : null);
  const [phase, setPhase] = useState(pending ? "waiting" : "idle"); // idle | sending | waiting | failed | timeout
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (order.payment?.status === "pending" && phase === "idle") {
      setPaymentId(order.payment.id);
      setPhase("waiting");
    }
  }, [order.payment?.id, order.payment?.status, phase]);

  const applyStatus = useCallback((payment) => {
    if (payment.status === "success") {
      onPaid();
      return "done";
    }
    if (payment.status === "failed" || payment.status === "cancelled") {
      if (isStillProcessing(payment.result_desc)) {
        setMessage("Safaricom is still processing your prompt. Finish entering your PIN or check again shortly.");
        return "pending";
      }
      setMessage(friendlyError(payment.result_desc));
      setPhase("failed");
      return "done";
    }
    return "pending";
  }, [onPaid]);

  useEffect(() => {
    if (phase !== "waiting" || !paymentId) return undefined;
    let active = true;
    const started = Date.now();

    const timer = setInterval(async () => {
      try {
        const payment = await getPaymentStatus(paymentId);
        if (!active) return;
        const outcome = applyStatus(payment);
        if (outcome === "done") {
          clearInterval(timer);
        } else if (Date.now() - started > GIVE_UP_MS) {
          clearInterval(timer);
          setPhase("timeout");
        }
      } catch {
        /* network blip: keep polling */
      }
    }, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [phase, paymentId, applyStatus]);

  async function checkNow() {
    if (!paymentId) return;
    setChecking(true);
    try {
      const payment = await getPaymentStatus(paymentId);
      applyStatus(payment);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setChecking(false);
    }
  }

  async function pay(e) {
    e.preventDefault();
    const cleaned = phone.trim();
    if (!cleaned) {
      setMessage("Enter the M-Pesa phone number to receive the prompt.");
      setPhase("failed");
      return;
    }
    setPhase("sending");
    setMessage("");
    try {
      const payment = await initiatePayment({ order: order.reference, phone: cleaned });
      setPaymentId(payment.id);
      setPhase("waiting");
    } catch (err) {
      setMessage(errorMessage(err));
      setPhase("failed");
    }
  }

  const amount = formatKSh(toCents(order.total));

  if (phase === "waiting") {
    return (
      <div className="mpesa-wait" role="status">
        <div className="d-flex align-items-center gap-2 mb-2">
          <span className="spinner-border spinner-border-sm text-success" aria-hidden="true" />
          <strong>Check your phone ({phone})</strong>
        </div>
        <p className="small mb-2">
          We sent an M-Pesa prompt for <strong>{amount}</strong>. Enter your PIN—this page updates on its own.
        </p>
        {message && <p className="small text-muted mb-3">{message}</p>}
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-mpesa btn-sm px-3"
            onClick={checkNow}
            disabled={checking}
          >
            {checking ? "Checking..." : "I've entered my PIN"}
          </button>
          <button
            type="button"
            className="btn btn-ce-outline btn-sm"
            onClick={() => {
              setMessage("");
              setPhase("idle");
            }}
          >
            Use another number
          </button>
        </div>
      </div>
    );
  }

  if (phase === "timeout") {
    return (
      <div className="mpesa-notice" role="status">
        <p className="small mb-3">
          M-Pesa is taking longer than usual to confirm <strong>{amount}</strong>. If you already entered your PIN, check again before sending a new prompt.
        </p>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-mpesa btn-sm px-3" onClick={() => setPhase("waiting")}>
            Check again
          </button>
          <button type="button" className="btn btn-ce-outline btn-sm" onClick={() => setPhase("idle")}>
            Send a new request
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={pay} noValidate>
      {phase === "failed" && (
        <div className="alert alert-danger py-2 small mb-3" role="alert">
          {message}
        </div>
      )}

      <Field
        id="pay-phone"
        label="M-Pesa Phone Number *"
        type="tel"
        autoComplete="tel"
        placeholder="e.g. 07XXXXXXXX or 01XXXXXXXX"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        required
      />

      <div className="mpesa-hint mb-3">
        <i className="bi bi-phone" aria-hidden="true" />
        <span>An M-Pesa prompt will appear on your phone asking for your PIN.</span>
      </div>

      <button type="submit" className="btn btn-mpesa w-100" disabled={phase === "sending"}>
        <i className="bi bi-phone" aria-hidden="true" />
        <span>
          {phase === "sending"
            ? "Sending prompt..."
            : phase === "failed"
              ? `Try again · ${amount}`
              : `Pay ${amount} via M-Pesa`}
        </span>
      </button>
    </form>
  );
}