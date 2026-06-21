MM.ready(() => {
  const session = MM.requireAuth();
  if (!session) return;

  const urlParams = new URLSearchParams(window.location.search);
  const plan = urlParams.get('plan') || 'pro';

  if (!['pro', 'business'].includes(plan)) {
    MM.toast('Invalid plan selected. Defaulting to Pro.', 'error');
  }

  // DOM Elements
  const planBadge = document.getElementById('planBadge');
  const planName = document.getElementById('planName');
  const planDesc = document.getElementById('planDesc');
  const planPrice = document.getElementById('planPrice');
  const stripeOption = document.getElementById('stripeOption');
  const stripePayBtn = document.getElementById('stripePayBtn');
  const upiQrCode = document.getElementById('upiQrCode');
  const ownerUpiText = document.getElementById('ownerUpiText');
  const upiAmountText = document.getElementById('upiAmountText');

  // Plan Details Map
  const planDetails = {
    pro: {
      name: 'MoneyMind Pro',
      price: 99,
      badgeClass: 'pro',
      desc: 'Unlock unlimited transaction logging, goals, budgets, and personalized AI budgeting advisor insights.'
    },
    business: {
      name: 'MoneyMind Business',
      price: 250,
      badgeClass: 'business',
      desc: 'Get full team access, priority support, unlimited reports export, and multi-currency reporting. Billed every 2 months.'
    }
  };

  const currentPlan = planDetails[plan] || planDetails.pro;

  // Render Plan Details in Summary
  planBadge.textContent = plan.toUpperCase() + ' PLAN';
  planBadge.className = `plan-badge ${currentPlan.badgeClass}`;
  planName.textContent = currentPlan.name;
  planDesc.textContent = currentPlan.desc;
  planPrice.textContent = `₹${currentPlan.price}`;
  upiAmountText.textContent = `₹${currentPlan.price}`;

  // Fetch configurations from server
  let paymentConfig = {};
  
  (async () => {
    try {
      const res = await fetch('/api/payments/config', {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (res.ok) {
        paymentConfig = await res.json();
        
        // Handle Stripe Option Display
        if (paymentConfig.stripeEnabled) {
          stripeOption.style.display = 'block';
        }

        // Handle UPI Option Generation
        const upiId = paymentConfig.ownerUpiId || '9927656590@ptyes'; // fallback UPI
        ownerUpiText.textContent = upiId;

        // UPI Pay URL schema
        const upiUrl = `upi://pay?pa=${upiId}&pn=MoneyMind%20AI&am=${currentPlan.price}&cu=INR&tn=Upgrade%20to%20MoneyMind%20${plan.toUpperCase()}`;
        upiQrCode.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUrl)}`;
      }
    } catch (err) {
      console.error('Failed to load payment configuration:', err);
      // Fallback settings in case of backend api failures
      ownerUpiText.textContent = '9927656590@ptyes';
      const upiUrl = `upi://pay?pa=9927656590@ptyes&pn=MoneyMind%20AI&am=${currentPlan.price}&cu=INR&tn=Upgrade%20to%20MoneyMind%20${plan.toUpperCase()}`;
      upiQrCode.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUrl)}`;
    }
  })();

  // Card formatting
  const cardNumberInput = document.getElementById('cardNumber');
  cardNumberInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    let matches = value.match(/\d{4,16}/g);
    let match = (matches && matches[0]) || '';
    let parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    if (parts.length > 0) {
      e.target.value = parts.join(' ');
    } else {
      e.target.value = value;
    }
  });

  const cardExpiryInput = document.getElementById('cardExpiry');
  cardExpiryInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (value.length >= 2) {
      e.target.value = value.substring(0, 2) + '/' + value.substring(2, 4);
    } else {
      e.target.value = value;
    }
  });

  // Handle Stripe Pay Button Click
  if (stripePayBtn) {
    stripePayBtn.addEventListener('click', async () => {
      stripePayBtn.disabled = true;
      stripePayBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Directing to Stripe...';

      try {
        const response = await fetch('/api/payments/create-checkout-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.token}`
          },
          body: JSON.stringify({ plan })
        });

        const data = await response.json();
        if (response.ok && data.url) {
          window.location.href = data.url;
        } else {
          stripePayBtn.disabled = false;
          stripePayBtn.innerHTML = '<i class="fa-solid fa-lock"></i> Pay with Stripe Checkout';
          MM.toast(data.error || 'Failed to initialize Stripe checkout.', 'error');
        }
      } catch (err) {
        stripePayBtn.disabled = false;
        stripePayBtn.innerHTML = '<i class="fa-solid fa-lock"></i> Pay with Stripe Checkout';
        console.error('Stripe Payment Error:', err);
        MM.toast('Connection error, please try again.', 'error');
      }
    });
  }

  // Handle Mock Card Form Submission
  document.getElementById('mockCardForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payBtn = document.getElementById('cardPayBtn');
    payBtn.disabled = true;
    payBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing simulated payment...';

    // Simulate 1.5s gateway delay
    setTimeout(async () => {
      try {
        const res = await fetch('/api/payments/upgrade-mock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.token}`
          },
          body: JSON.stringify({ plan })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          // Update plan in local session
          MM.setSession({ ...session, plan: data.plan });
          MM.toast(`Plan upgraded to ${data.plan.toUpperCase()} successfully!`, 'success');
          
          setTimeout(() => {
            window.location.href = 'settings.html?status=success';
          }, 1000);
        } else {
          payBtn.disabled = false;
          payBtn.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Pay Securely (Simulated)';
          MM.toast(data.error || 'Failed to upgrade plan', 'error');
        }
      } catch (err) {
        payBtn.disabled = false;
        payBtn.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Pay Securely (Simulated)';
        MM.toast('Backend communication failed.', 'error');
      }
    }, 1500);
  });

  // Handle UPI Verification Form Submission
  document.getElementById('upiVerifyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const verifyBtn = e.target.querySelector('button[type="submit"]');
    const txId = document.getElementById('upiTxId').value.trim();

    if (!txId) {
      return MM.toast('Please enter a transaction ID', 'error');
    }

    verifyBtn.disabled = true;
    verifyBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying transaction...';

    // Simulate UPI verification delay
    setTimeout(async () => {
      try {
        const res = await fetch('/api/payments/upgrade-mock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.token}`
          },
          body: JSON.stringify({ plan })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          MM.setSession({ ...session, plan: data.plan });
          MM.toast(`Transaction verified! Plan upgraded to ${data.plan.toUpperCase()}.`, 'success');
          
          setTimeout(() => {
            window.location.href = 'settings.html?status=success';
          }, 1000);
        } else {
          verifyBtn.disabled = false;
          verifyBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Submit & Verify Payment';
          MM.toast(data.error || 'Verification failed. Try again.', 'error');
        }
      } catch (err) {
        verifyBtn.disabled = false;
        verifyBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Submit & Verify Payment';
        MM.toast('Backend verification failed.', 'error');
      }
    }, 1500);
  });
});
