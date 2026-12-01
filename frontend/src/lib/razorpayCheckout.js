let checkoutScript

export function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve()
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Could not load Razorpay Checkout. Please try again.'))
      document.head.appendChild(script)
    }).catch((error) => {
      checkoutScript = null
      throw error
    })
  }
  return checkoutScript
}

export function openRazorpayCheckout(order, email) {
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: 'Fantasy',
      description: 'Task posting fee',
      prefill: { email },
      handler: (response) => resolve({
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature,
      }),
      modal: { ondismiss: () => reject(new Error('Checkout closed. No task was published.')) },
    })
    checkout.open()
  })
}
