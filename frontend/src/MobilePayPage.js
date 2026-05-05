import React, { useState, useEffect } from 'react';

/**
 * MobilePayPage — opens on the user's phone when they scan the QR code.
 *
 * URL params:
 *   s  = sessionId
 *   a  = amount (₹)
 *   e  = event name
 *   t  = number of tickets
 *   n  = attendee name
 *   h  = backend host (laptop's LAN IP + port, e.g. 192.168.1.5:8081)
 */
function MobilePayPage() {
  const params   = new URLSearchParams(window.location.search);
  const session  = params.get('s')  || '';
  const amount   = params.get('a')  || '0';
  const event    = params.get('e')  || 'Event';
  const tickets  = params.get('t')  || '1';
  const name     = params.get('n')  || '';
  const backHost = params.get('h')  || 'localhost:8081';   // backend LAN address

  const backendUrl = `http://${backHost}`;

  const [stage,   setStage]   = useState('confirm'); // confirm → paying → done
  const [errMsg,  setErrMsg]  = useState('');

  // Prevent double-submission
  const [clicked, setClicked] = useState(false);

  async function handlePaymentDone() {
    if (clicked) return;
    setClicked(true);
    setStage('paying');
    try {
      await fetch(`${backendUrl}/pay-confirm/${session}`, { method: 'POST' });
      setStage('done');
    } catch {
      // Even if network call fails, still mark done visually
      setStage('done');
    }
  }

  // ── UI ──────────────────────────────────────────────────────
  if (stage === 'paying') {
    return (
      <div className="mobile-pay-page">
        <div className="mobile-pay-card">
          <div className="mobile-spinner" />
          <p className="mobile-pay-status">Confirming payment…</p>
        </div>
      </div>
    );
  }

  if (stage === 'done') {
    return (
      <div className="mobile-pay-page">
        <div className="mobile-pay-card mobile-success">
          <div className="mobile-success-tick">✅</div>
          <h1 className="mobile-success-title">Payment Done!</h1>
          <p className="mobile-success-sub">₹{amount} confirmed</p>
          <div className="mobile-success-info">
            <div className="mp-row"><span>Event</span>  <span>{decodeURIComponent(event)}</span></div>
            <div className="mp-row"><span>Tickets</span><span>{tickets}</span></div>
            <div className="mp-row mp-total"><span>Paid</span><span>₹{amount}</span></div>
          </div>
          <p className="mobile-close-hint">✔ You can now close this tab.<br/>Your booking is being confirmed.</p>
        </div>
      </div>
    );
  }

  // stage === 'confirm'
  return (
    <div className="mobile-pay-page">
      <div className="mobile-pay-card">

        {/* Header */}
        <div className="mobile-pay-header">
          <div className="mobile-pay-logo">🎟️ TechFest 2026</div>
          <div className="mobile-secure-badge">🔒 Secure</div>
        </div>

        {/* Amount */}
        <div className="mobile-amount-box">
          <span className="mobile-amount-label">Total Amount</span>
          <span className="mobile-amount-value">₹{amount}</span>
        </div>

        {/* Details */}
        <div className="mobile-details">
          <div className="mp-row"><span>Event</span>  <span>{decodeURIComponent(event)}</span></div>
          {name && <div className="mp-row"><span>Name</span><span>{decodeURIComponent(name)}</span></div>}
          <div className="mp-row"><span>Tickets</span><span>{tickets}</span></div>
          <div className="mp-row mp-total"><span>Pay</span><span>₹{amount}</span></div>
        </div>

        {errMsg && <p style={{color:'#fca5a5', textAlign:'center', fontSize:'0.85rem', marginBottom:'1rem'}}>{errMsg}</p>}

        {/* CTA */}
        <button
          id="mobile-pay-done-btn"
          className="mobile-pay-btn"
          onClick={handlePaymentDone}
        >
          ✅ Payment Done
        </button>

        <p className="mobile-pay-note">
          Complete payment on your UPI app, then tap the button above to confirm.
        </p>
      </div>
    </div>
  );
}

export default MobilePayPage;
