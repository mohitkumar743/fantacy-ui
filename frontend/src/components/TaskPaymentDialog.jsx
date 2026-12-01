const rupees = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(amount)

export default function TaskPaymentDialog({ step, budget, mode, error, retryVerification, onClose, onProceed, onViewTask }) {
  if (step === 'closed' || step === 'checkout') return null

  const processing = step === 'processing'
  const success = step === 'success'

  return (
    <div className="task-modal-backdrop" onMouseDown={() => { if (!processing) onClose() }}>
      <div className="task-modal payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title" onMouseDown={(event) => event.stopPropagation()}>
        {!processing && <button type="button" className="modal-close" aria-label="Close payment dialog" onClick={onClose}>×</button>}
        <span className="payment-label">{mode === 'test' ? 'Razorpay test mode' : 'Razorpay checkout'}</span>
        {processing ? <>
          <span className="payment-spinner" aria-hidden="true" />
          <h2 id="payment-title">Processing payment</h2>
          <p>Preparing checkout or verifying your payment. Please wait.</p>
        </> : success ? <>
          <span className="payment-success-icon" aria-hidden="true">✓</span>
          <h2 id="payment-title">Payment successful</h2>
          <p>{mode === 'test' ? 'Your task is published. This was a Razorpay test payment; no real money was charged.' : 'Your task is published and your posting fee was paid through Razorpay.'}</p>
          <button type="button" className="payment-action" onClick={onViewTask}>View your task <span aria-hidden="true">→</span></button>
        </> : <>
          <h2 id="payment-title">Make payment</h2>
          <p>The ₹100 posting fee is included in the budget you entered.</p>
          <div className="payment-breakdown">
            <div><span>Your total budget</span><strong>{rupees(Number(budget))}</strong></div>
            <div><span>Posting fee</span><strong>{rupees(100)}</strong></div>
            <div className="payment-breakdown-total"><span>Available for the task</span><strong>{rupees(Number(budget) - 100)}</strong></div>
          </div>
          <p className="payment-demo-note">{mode === 'test' ? 'Razorpay test checkout will open. Use a test payment method; no real money is charged.' : mode === 'live' ? 'Razorpay checkout will open to pay the ₹100 posting fee.' : 'Payment details will appear in Razorpay Checkout.'}</p>
          {error && <p className="payment-error" role="alert">{error}</p>}
          <button type="button" className="payment-action" onClick={onProceed}>{retryVerification ? 'Retry verification' : 'Proceed to payment'} <span aria-hidden="true">→</span></button>
        </>}
      </div>
    </div>
  )
}
