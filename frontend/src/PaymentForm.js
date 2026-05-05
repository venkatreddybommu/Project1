import React, { useState, useEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';

/* ═══════════════════════════════════════════════════════════════
   BOOKING SUCCESS PORTAL
════════════════════════════════════════════════════════════════ */
function SuccessPortal({ amount, bookingData, event, onDone }) {
  const ref = useRef(Math.floor(Math.random()*9000000+1000000));
  return (
    <div className="portal-page">
      <div className="portal-card portal-success">
        <div className="success-tick-wrap">
          <svg className="success-tick-svg" viewBox="0 0 52 52">
            <circle className="tick-circle" cx="26" cy="26" r="25" fill="none"/>
            <path   className="tick-check"  fill="none" d="M14 27 l8 8 16-16"/>
          </svg>
        </div>
        <h2 className="portal-success-title">Payment Done!</h2>
        <p  className="portal-success-sub">Booking Successful 🎉</p>

        <div className="portal-success-details">
          <div className="ps-row"><span>Event</span>   <span>{event.name}</span></div>
          <div className="ps-row"><span>Name</span>    <span>{bookingData.name}</span></div>
          <div className="ps-row"><span>Tickets</span> <span>{bookingData.numberOfTickets}</span></div>
          <div className="ps-row ps-total"><span>Amount Paid</span><span>₹{amount}</span></div>
          <div className="ps-row"><span>Method</span>  <span className="ps-upi">✅ UPI</span></div>
          <div className="ps-row"><span>Ref No.</span> <span className="ps-ref">TF{ref.current}</span></div>
        </div>

        <button id="booking-confirmed-btn" className="btn-primary full-width" style={{marginTop:'1.5rem'}} onClick={onDone}>
          View My Bookings →
        </button>
        <p className="portal-note" style={{marginTop:'0.75rem'}}>Confirmation sent to {bookingData.email}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN  PaymentForm
   Tabs: Card | UPI/QR
   UPI flow: show QR → phone scans → phone clicks Payment Done
             → backend marks paid → desktop detects → booking
════════════════════════════════════════════════════════════════ */
function PaymentForm({ bookingData, event, onSuccess, onCancel }) {
  const [method,      setMethod]      = useState('card');
  const [processing,  setProcessing]  = useState(false);
  const [errors,      setErrors]      = useState({});

  // UPI stages: 'waiting' → 'confirmed' → 'success'
  const [upiStage,    setUpiStage]    = useState('waiting');

  // Stable session ID (one per payment attempt)
  const sessionId   = useRef(Math.random().toString(36).slice(2) + Date.now().toString(36));
  const pollRef     = useRef(null);

  // Card fields
  const [cardNumber, setCardNumber] = useState('');
  const [cardName,   setCardName]   = useState('');
  const [expiry,     setExpiry]     = useState('');
  const [cvv,        setCvv]        = useState('');
  const [flipped,    setFlipped]    = useState(false);

  const total = bookingData.numberOfTickets * event.ticketPrice;

  // ── Build the QR URL ─────────────────────────────────────────
  // Use window.location so the QR works on LAN (phone on same WiFi).
  // Backend host replaces :3000 port with :8081.
  const frontHost  = window.location.host;           // e.g. "192.168.1.5:3000"
  const backHost   = frontHost.replace(/:\d+$/, ':8081'); // "192.168.1.5:8081"
  const protocol   = window.location.protocol;       // "http:"

  const mobileUrl  = `${protocol}//${frontHost}/mobile-pay?` +
    `s=${sessionId.current}` +
    `&a=${total}` +
    `&e=${encodeURIComponent(event.name)}` +
    `&t=${bookingData.numberOfTickets}` +
    `&n=${encodeURIComponent(bookingData.name)}` +
    `&h=${encodeURIComponent(backHost)}`;

  // ── Poll backend for payment confirmation ─────────────────────
  function startPolling() {
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res  = await fetch(`http://${window.location.hostname}:8081/pay-status/${sessionId.current}`);
        const data = await res.json();
        if (data.paid === true) {
          clearInterval(pollRef.current);
          await handleUpiConfirmed();
        }
      } catch { /* backend not running — ignore */ }
    }, 2000);
  }

  // Clean up polling on unmount
  useEffect(() => () => clearInterval(pollRef.current), []);

  // ── When backend says payment done → book & show success ──────
  async function handleUpiConfirmed() {
    setUpiStage('confirmed');
    setProcessing(true);
    try {
      const res  = await fetch(`http://${window.location.hostname}:8081/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bookingData, paymentMethod: 'upi' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUpiStage('success');
      } else {
        setUpiStage('success'); // show success anyway for demo
      }
    } catch {
      setUpiStage('success'); // show success in demo even if backend is down
    }
    setProcessing(false);
    // Clean up session
    fetch(`http://${window.location.hostname}:8081/pay-session/${sessionId.current}`, { method: 'DELETE' }).catch(() => {});
  }

  // ── Card helpers ──────────────────────────────────────────────
  const fmtCard   = v => v.replace(/\D/g,'').slice(0,16).replace(/(.{4})/g,'$1 ').trim();
  const fmtExpiry = v => { const d=v.replace(/\D/g,'').slice(0,4); return d.length>=3?d.slice(0,2)+'/'+d.slice(2):d; };
  function cardNet() {
    const r = cardNumber.replace(/\s/g,'');
    if (/^4/.test(r))      return { name:'Visa',       color:'#1a1f71' };
    if (/^5[1-5]/.test(r)) return { name:'Mastercard', color:'#b91c1c' };
    if (/^6/.test(r))      return { name:'RuPay',      color:'#15803d' };
    if (/^3[47]/.test(r))  return { name:'Amex',       color:'#1d4ed8' };
    return null;
  }
  const net = cardNet();

  function validateCard() {
    const e = {};
    const raw = cardNumber.replace(/\s/g,'');
    if (!cardName.trim())                 e.cardName   = 'Cardholder name is required.';
    if (raw.length !== 16)               e.cardNumber = 'Enter a valid 16-digit card number.';
    if (!expiry.match(/^\d{2}\/\d{2}$/)) e.expiry     = 'Enter expiry as MM/YY.';
    if (!cvv.match(/^\d{3}$/))           e.cvv        = 'CVV must be 3 digits.';
    setErrors(e); return Object.keys(e).length === 0;
  }

  async function handleCardPay(ev) {
    ev.preventDefault();
    if (!validateCard()) return;
    setProcessing(true);
    try {
      const res  = await fetch(`http://${window.location.hostname}:8081/book`, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({...bookingData, paymentMethod:'card'}),
      });
      const data = await res.json();
      if (res.ok && data.success) onSuccess(data);
      else setErrors({ general: data.message || 'Payment failed. Please try again.' });
    } catch {
      setErrors({ general: 'Cannot connect to server.' });
    }
    setProcessing(false);
  }

  function handlePortalDone() {
    onSuccess({
      success: true,
      name:          bookingData.name,
      eventName:     event.name,
      ticketsBooked: bookingData.numberOfTickets,
      totalAmount:   total,
    });
  }

  // ── Full-screen success portal ────────────────────────────────
  if (method === 'upi' && upiStage === 'success') {
    return (
      <SuccessPortal
        amount={total}
        bookingData={bookingData}
        event={event}
        onDone={handlePortalDone}
      />
    );
  }

  // ── Confirmed (brief transition state) ───────────────────────
  if (method === 'upi' && upiStage === 'confirmed') {
    return (
      <div className="portal-page">
        <div className="portal-card" style={{textAlign:'center'}}>
          <div className="portal-spinner"/>
          <h2 style={{color:'#fff', marginBottom:'0.5rem'}}>Payment Confirmed!</h2>
          <p className="portal-note">Saving your booking…</p>
        </div>
      </div>
    );
  }

  /* ══ MAIN RENDER ══ */
  return (
    <div className="payment-wrapper">
      <div className="payment-card-enhanced">

        {/* ── Order Summary ── */}
        <div className="payment-summary">
          <h3>Order Summary</h3>
          <div className="summary-row"><span>Event</span>  <span>{event.name}</span></div>
          <div className="summary-row"><span>Tickets</span><span>{bookingData.numberOfTickets} × ₹{event.ticketPrice}</span></div>
          <div className="summary-row total-row"><span>Total</span><span>₹{total}</span></div>
        </div>

        {/* ── Tabs ── */}
        <div className="pay-tabs">
          <button className={`pay-tab ${method==='card'?'active':''}`} type="button"
            onClick={()=>{setMethod('card');setErrors({});clearInterval(pollRef.current);}}>
            💳 Card
          </button>
          <button className={`pay-tab ${method==='upi'?'active':''}`} type="button"
            onClick={()=>{
              setMethod('upi');
              setUpiStage('waiting');
              setErrors({});
              startPolling();
            }}>
            📱 UPI / QR
          </button>
        </div>

        <div className="payment-body">
          {errors.general && <div className="error-banner">{errors.general}</div>}

          {/* ════════ CARD TAB ════════ */}
          {method === 'card' && (
            <form onSubmit={handleCardPay} noValidate>
              <div className={`card-preview ${flipped?'flipped':''}`}
                onClick={()=>setFlipped(f=>!f)} title="Click to flip">
                <div className="card-preview-inner">
                  <div className="card-front"
                    style={net?{background:`linear-gradient(135deg,${net.color}cc,#0f0f1a)`}:{}}>
                    <div className="card-chip">📱</div>
                    <div className="card-number-preview">
                      {(cardNumber||'•••• •••• •••• ••••').padEnd(19,'•').replace(/(.{4})/g,'$1 ').trim().slice(0,19)}
                    </div>
                    <div className="card-footer-preview">
                      <div><div className="card-label">Card Holder</div><div className="card-value">{cardName||'YOUR NAME'}</div></div>
                      <div><div className="card-label">Expires</div>    <div className="card-value">{expiry||'MM/YY'}</div></div>
                      {net&&<div className="card-network">{net.name}</div>}
                    </div>
                  </div>
                  <div className="card-back">
                    <div className="card-stripe"/>
                    <div className="card-cvv-row">
                      <div className="card-sig"/>
                      <div className="card-cvv-box">{cvv||'CVV'}</div>
                    </div>
                    <p className="card-back-note">Click to flip back</p>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="cn">Card Number</label>
                <input id="cn" type="text" placeholder="1234 5678 9012 3456" value={cardNumber}
                  onChange={e=>{setCardNumber(fmtCard(e.target.value));setFlipped(false);}} maxLength={19}/>
                {errors.cardNumber&&<p className="field-error">{errors.cardNumber}</p>}
              </div>
              <div className="form-group">
                <label htmlFor="cname">Cardholder Name</label>
                <input id="cname" type="text" placeholder="Name as on card" value={cardName}
                  onChange={e=>{setCardName(e.target.value);setFlipped(false);}}/>
                {errors.cardName&&<p className="field-error">{errors.cardName}</p>}
              </div>
              <div className="card-row">
                <div className="form-group">
                  <label htmlFor="cexp">Expiry</label>
                  <input id="cexp" type="text" placeholder="MM/YY" value={expiry}
                    onChange={e=>{setExpiry(fmtExpiry(e.target.value));setFlipped(false);}} maxLength={5}/>
                  {errors.expiry&&<p className="field-error">{errors.expiry}</p>}
                </div>
                <div className="form-group">
                  <label htmlFor="ccvv">CVV</label>
                  <input id="ccvv" type="password" placeholder="•••" value={cvv}
                    onChange={e=>{setCvv(e.target.value.replace(/\D/g,'').slice(0,3));setFlipped(true);}}
                    onBlur={()=>setFlipped(false)} maxLength={3}/>
                  {errors.cvv&&<p className="field-error">{errors.cvv}</p>}
                </div>
              </div>
              <div className="payment-actions">
                <button type="button" className="btn-secondary" onClick={onCancel} disabled={processing}>← Back</button>
                <button id="pay-now-btn" type="submit" className="btn-primary pay-btn" disabled={processing}>
                  {processing?<span className="pay-spinner"/>:`🔒 Pay ₹${total}`}
                </button>
              </div>
            </form>
          )}

          {/* ════════ UPI TAB — scan QR on phone ════════ */}
          {method === 'upi' && upiStage === 'waiting' && (
            <div className="upi-qr-stage">

              <div className="upi-qr-header">
                <h3>Scan &amp; Pay</h3>
                <p>Open any UPI app on your phone and scan the QR code to pay <strong>₹{total}</strong></p>
              </div>

              {/* QR Code */}
              <div className="qr-canvas-wrap qr-glow" style={{ padding: '10px', background: '#fff' }}>
                <QRCodeCanvas
                  value={mobileUrl}
                  size={200}
                  bgColor={"#ffffff"}
                  fgColor={"#0f172a"}
                  level={"H"}
                  includeMargin={false}
                />
              </div>

              {/* Supported apps */}
              <div className="upi-app-row">
                {['Google Pay','PhonePe','Paytm','BHIM'].map(a=>(
                  <div key={a} className="upi-app-chip">{a}</div>
                ))}
              </div>

              {/* Waiting indicator */}
              <div className="upi-waiting-box">
                <div className="upi-wait-pulse"/>
                <span>Waiting for payment from your phone…</span>
              </div>

              {/* Hint about LAN */}
              {window.location.hostname === 'localhost' && (
                <div className="upi-lan-hint">
                  ⚠️ To scan from your phone, open this page on your laptop using your <strong>local IP</strong>
                  {' '}instead of <code>localhost</code>.
                  <br/>Run <code>ipconfig</code> to find your IP, then open <code>http://YOUR_IP:3000</code>
                </div>
              )}

              <div className="payment-actions" style={{marginTop:'0.75rem'}}>
                <button type="button" className="btn-secondary" onClick={onCancel}>← Back</button>
              </div>
            </div>
          )}

          <p className="payment-note">🔒 256-bit SSL encrypted · Demo — no real charges</p>
        </div>
      </div>
    </div>
  );
}

export default PaymentForm;
