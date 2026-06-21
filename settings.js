MM.ready(() => {
  const session = MM.getSession();
  if (!session) return;
  MM.initSidebar();

  const profName = document.getElementById('profName');
  const profEmail = document.getElementById('profEmail');
  const prefCurrency = document.getElementById('prefCurrency');
  const prefDark = document.getElementById('prefDark');
  const prefNotif = document.getElementById('prefNotif');
  const storyRole = document.getElementById('storyRole');
  const storyText = document.getElementById('storyText');

  // Load profile fields from session
  profName.value = session.name || '';
  profEmail.value = session.email || '';
  
  // Load preferences from cache
  const prefs = MM.getPrefs();
  prefCurrency.value = prefs.currency || 'INR';
  prefDark.checked = !!prefs.dark;
  prefNotif.checked = prefs.notifications !== false;

  // Fetch existing testimonial/story
  (async () => {
    try {
      const res = await fetch('/api/feedback/me', {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data) {
          storyRole.value = data.role || '';
          storyText.value = data.text || '';
        }
      }
    } catch (err) {
      console.error('Failed to load user story:', err);
    }
  })();

  // Profile save
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newName = profName.value.trim();
    const newEmail = profEmail.value.trim().toLowerCase();
    if (!newName || !newEmail) return MM.toast('Name and email required', 'error');

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`
        },
        body: JSON.stringify({ name: newName, email: newEmail })
      });

      const data = await response.json();

      if (!response.ok) {
        return MM.toast(data.error || 'Failed to update profile', 'error');
      }

      // Update local session storage
      MM.setSession({ ...session, name: newName, email: newEmail });
      MM.toast('Profile updated', 'success');
    } catch (err) {
      console.error('Profile update failed:', err);
      MM.toast('Server connection failed.', 'error');
    }
  });

  // Story / Testimonial submit
  document.getElementById('storyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const role = storyRole.value.trim();
    const text = storyText.value.trim();
    if (!role || !text) return MM.toast('Role and story text required', 'error');

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`
        },
        body: JSON.stringify({ role, text })
      });

      const data = await response.json();

      if (!response.ok) {
        return MM.toast(data.error || 'Failed to submit story', 'error');
      }

      MM.toast('Thank you! Your story has been saved.', 'success');
    } catch (err) {
      console.error('Story submission failed:', err);
      MM.toast('Server connection failed.', 'error');
    }
  });

  // Preferences Change Handlers
  prefCurrency.addEventListener('change', () => {
    MM.savePrefs({ ...MM.getPrefs(), currency: prefCurrency.value });
    MM.toast('Currency updated', 'success');
  });
  
  prefDark.addEventListener('change', () => {
    MM.savePrefs({ ...MM.getPrefs(), dark: prefDark.checked });
  });
  
  prefNotif.addEventListener('change', () => {
    MM.savePrefs({ ...MM.getPrefs(), notifications: prefNotif.checked });
  });

  // Reset Data
  document.getElementById('resetData').addEventListener('click', async () => {
    if (!confirm('This will delete ALL expenses, incomes, budgets and goals from the database. Continue?')) return;
    
    try {
      const response = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.token}`
        }
      });

      if (response.ok) {
        // Clear local cache variables
        MM._cache.expenses = [];
        MM._cache.incomes = [];
        MM._cache.budget = { amount: 0 };
        MM._cache.goals = [];
        
        MM.toast('All data cleared successfully', 'success');
      } else {
        MM.toast('Failed to clear data from server', 'error');
      }
    } catch (err) {
      console.error('Reset failed:', err);
      MM.toast('Server connection failed.', 'error');
    }
  });

  // Subscription Plan logic
  const planStatusText = document.getElementById('planStatusText');
  const planBenefitsText = document.getElementById('planBenefitsText');
  const planUpgradeActions = document.getElementById('planUpgradeActions');

  // Get current plan from cache or session
  const currentPlan = MM._cache.plan || session.plan || 'free';
  planStatusText.textContent = currentPlan;

  if (currentPlan === 'free') {
    planBenefitsText.innerHTML = 'Basic features enabled. Limits: 10 expenses, 5 incomes, 2 goals. <strong>AI advisor insights are locked.</strong>';
    planUpgradeActions.innerHTML = `
      <a href="checkout.html?plan=pro" class="btn btn-primary" style="text-decoration:none;"><i class="fa-solid fa-gem"></i> Upgrade to Pro (₹99/mo)</a>
      <a href="checkout.html?plan=business" class="btn btn-outline" style="text-decoration:none;"><i class="fa-solid fa-briefcase"></i> Go Business (₹250/2 mos)</a>
    `;
  } else if (currentPlan === 'pro') {
    planBenefitsText.innerHTML = 'Pro features enabled! Unlimited transaction tracking, unlimited budgets and goals, and <strong>Personalized AI Advisor Insights</strong> are active.';
    planUpgradeActions.innerHTML = `
      <a href="checkout.html?plan=business" class="btn btn-primary" style="text-decoration:none;"><i class="fa-solid fa-briefcase"></i> Upgrade to Business (₹250/2 mos)</a>
      <button class="btn btn-outline" id="downgradeFreeBtn"><i class="fa-solid fa-circle-minus"></i> Cancel Subscription (Free Plan)</button>
    `;
  } else if (currentPlan === 'business') {
    planBenefitsText.innerHTML = 'Business Plan active! Full multi-member collaboration, export options, unlimited sync, and priorities active.';
    planUpgradeActions.innerHTML = `
      <button class="btn btn-outline" id="downgradeFreeBtn"><i class="fa-solid fa-circle-minus"></i> Cancel Subscription (Free Plan)</button>
    `;
  }

  // Handle Cancel subscription to downgrade to Free
  const cancelBtn = document.getElementById('downgradeFreeBtn');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', async () => {
      if (!confirm('Are you sure you want to cancel your subscription and downgrade to Free plan? This will lock AI features and limit transaction storage.')) return;
      
      cancelBtn.disabled = true;
      cancelBtn.textContent = 'Cancelling...';
      
      try {
        const res = await fetch('/api/payments/upgrade-mock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.token}`
          },
          body: JSON.stringify({ plan: 'free' })
        });
        
        const data = await res.json();
        if (res.ok && data.success) {
          MM.setSession({ ...session, plan: 'free' });
          MM._cache.plan = 'free';
          MM.toast('Subscription cancelled. Downgraded to Free.', 'success');
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        } else {
          cancelBtn.disabled = false;
          cancelBtn.innerHTML = '<i class="fa-solid fa-circle-minus"></i> Cancel Subscription';
          MM.toast(data.error || 'Failed to downgrade plan.', 'error');
        }
      } catch (err) {
        cancelBtn.disabled = false;
        cancelBtn.innerHTML = '<i class="fa-solid fa-circle-minus"></i> Cancel Subscription';
        MM.toast('Server connection failed.', 'error');
      }
    });
  }

  // Check if checkout redirect returned success
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('status') === 'success' || urlParams.get('checkout_session_id')) {
    const stripeSessionId = urlParams.get('checkout_session_id');
    if (stripeSessionId) {
      // Stripe payment success verification
      (async () => {
        try {
          const res = await fetch('/api/payments/verify-checkout', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.token}`
            },
            body: JSON.stringify({ sessionId: stripeSessionId })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            MM.setSession({ ...session, plan: data.plan });
            MM._cache.plan = data.plan;
            MM.toast('Stripe Checkout Payment Verified! Plan Upgraded.', 'success');
            setTimeout(() => {
              window.location.href = 'settings.html';
            }, 1500);
          } else {
            MM.toast('Failed to verify Stripe payment: ' + (data.error || 'unknown error'), 'error');
          }
        } catch (e) {
          console.error(e);
          MM.toast('Error connecting to verify payment.', 'error');
        }
      })();
    } else {
      MM.toast('Welcome to Pro! Plan upgraded successfully.', 'success');
      // Clean URL params
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }
});