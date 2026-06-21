MM.ready(() => {
  const session = MM.getSession();
  if (!session) return;
  MM.initSidebar();
  
  // Set greeting
  const firstName = session.name ? session.name.split(' ')[0] : 'User';
  document.getElementById('greetUser').textContent = `Welcome back, ${firstName} 👋`.replace('👋','');

  function calcMonthly() {
    const m = MM.thisMonth();
    const inc = MM.getIncomes().filter(x => MM.monthOf(x.date) === m).reduce((s, x) => s + Number(x.amount), 0);
    const exp = MM.getExpenses().filter(x => MM.monthOf(x.date) === m).reduce((s, x) => s + Number(x.amount), 0);
    return { inc, exp };
  }

  function calcTotals() {
    const allInc = MM.getIncomes().reduce((s, x) => s + Number(x.amount), 0);
    const allExp = MM.getExpenses().reduce((s, x) => s + Number(x.amount), 0);
    return { balance: allInc - allExp, savings: Math.max(0, allInc - allExp) };
  }

  function renderStats() {
    const { inc, exp } = calcMonthly();
    const { balance, savings } = calcTotals();
    document.getElementById('statBalance').textContent = MM.fmt(balance);
    document.getElementById('statIncome').textContent = MM.fmt(inc);
    document.getElementById('statExpense').textContent = MM.fmt(exp);
    document.getElementById('statSavings').textContent = MM.fmt(savings);
  }

  function renderRecent() {
    const expenses = MM.getExpenses().map(x => ({ ...x, _t: 'expense' }));
    const incomes = MM.getIncomes().map(x => ({ ...x, _t: 'income' }));
    const all = [...expenses, ...incomes].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 6);
    const body = document.getElementById('recentTxBody');
    const empty = document.getElementById('recentEmpty');
    
    if (!all.length) { 
      body.innerHTML = ''; 
      empty.classList.remove('hidden'); 
      return; 
    }
    
    empty.classList.add('hidden');
    body.innerHTML = all.map(t => `
      <tr>
        <td>${t._t === 'income' ? '<span class="badge-cat green">Income</span>' : '<span class="badge-cat">Expense</span>'}</td>
        <td>${t.category || t.source || '-'}</td>
        <td>${t.note || '-'}</td>
        <td>${t.date || '-'}</td>
        <td class="right ${t._t === 'income' ? 'amount-pos' : 'amount-neg'}">${t._t === 'income' ? '+' : '-'} ${MM.fmt(t.amount)}</td>
      </tr>
    `).join('');
  }

  async function renderAI() {
    const host = document.getElementById('aiInsights');
    if (!host) return;

    host.innerHTML = '<div class="ai-item"><i class="fa-solid fa-sparkles fa-spin"></i><p>MoneyMind AI is generating personalized financial insights using Gemini Flash...</p></div>';

    try {
      const token = MM.getToken();
      const res = await fetch('/api/ai/insights', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const insights = await res.json();
        if (!insights || insights.length === 0) {
          host.innerHTML = '<div class="ai-item"><i class="fa-solid fa-sparkles"></i><p>Log a few transactions and we will surface smart insights here.</p></div>';
        } else {
          host.innerHTML = insights.map(x => `<div class="ai-item"><i class="${x.i}"></i><p>${x.t}</p></div>`).join('');
        }
      } else {
        host.innerHTML = '<div class="ai-item"><i class="fa-solid fa-triangle-exclamation"></i><p>Failed to generate AI insights. Using offline metrics.</p></div>';
      }
    } catch (err) {
      console.error('AI Insights load failed:', err);
      host.innerHTML = '<div class="ai-item"><i class="fa-solid fa-triangle-exclamation"></i><p>Failed to load insights from Gemini.</p></div>';
    }
  }

  // AI Advisor Chat logic
  function initAIChat() {
    const plan = MM._cache.plan || session.plan || 'free';
    const chatInput = document.getElementById('aiChatInput');
    const sendBtn = document.getElementById('aiChatSendBtn');
    const chatWindow = document.getElementById('aiChatWindow');

    if (!chatInput || !sendBtn || !chatWindow) return;

    if (plan === 'free') {
      chatInput.disabled = true;
      chatInput.placeholder = 'Upgrade to Pro to chat with Gemini Advisor';
      sendBtn.disabled = true;
      chatWindow.innerHTML = `
        <div style="text-align: center; margin-top: 25px; padding: 10px;">
          <p style="font-weight:600; margin-bottom: 6px;"><i class="fa-solid fa-lock" style="color: #e11d48;"></i> Gemini advisor is Locked</p>
          <p class="muted small" style="margin-bottom: 12px; font-size: 12px;">Get personalized feedback and direct answers from Gemini AI by upgrading.</p>
          <a href="settings.html" class="btn btn-primary btn-sm" style="display:inline-block; font-size:12px; padding:6px 12px; text-decoration:none;"><i class="fa-solid fa-gem"></i> Upgrade to Pro</a>
        </div>
      `;
      return;
    }

    // Welcoming message for Pro/Business users
    chatWindow.innerHTML = `
      <div style="background: rgba(37,99,235,0.06); padding: 8px 12px; border-radius: 8px; align-self: flex-start; max-width: 85%; line-height: 1.4;">
        Hello! I am your interactive Gemini Financial Advisor. Ask me anything about your current budget, recent expenses, or savings goals.
      </div>
    `;

    // Send button event
    async function sendMessage() {
      const text = chatInput.value.trim();
      if (!text) return;

      // Add user message bubble
      const userBubble = document.createElement('div');
      userBubble.style.cssText = 'background: var(--brand); color: #fff; padding: 8px 12px; border-radius: 8px; align-self: flex-end; max-width: 85%; word-break: break-word; line-height: 1.4; margin-left: auto;';
      userBubble.textContent = text;
      chatWindow.appendChild(userBubble);
      chatWindow.scrollTop = chatWindow.scrollHeight;

      chatInput.value = '';
      chatInput.disabled = true;
      sendBtn.disabled = true;

      // Add typing indicator bubble
      const typingBubble = document.createElement('div');
      typingBubble.style.cssText = 'background: rgba(0,0,0,0.03); padding: 8px 12px; border-radius: 8px; align-self: flex-start; max-width: 85%; font-style: italic; color: var(--text-muted); line-height: 1.4;';
      typingBubble.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gemini is thinking...';
      chatWindow.appendChild(typingBubble);
      chatWindow.scrollTop = chatWindow.scrollHeight;

      try {
        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.token}`
          },
          body: JSON.stringify({ message: text })
        });

        const data = await response.json();
        typingBubble.remove();

        const replyBubble = document.createElement('div');
        replyBubble.style.cssText = 'background: rgba(37,99,235,0.06); padding: 8px 12px; border-radius: 8px; align-self: flex-start; max-width: 85%; word-break: break-word; line-height: 1.4;';
        
        if (response.ok && data.reply) {
          replyBubble.textContent = data.reply;
        } else {
          replyBubble.style.color = '#dc2626';
          replyBubble.textContent = data.error || 'Failed to get a response. Try again later.';
        }
        chatWindow.appendChild(replyBubble);
        chatWindow.scrollTop = chatWindow.scrollHeight;
      } catch (err) {
        typingBubble.remove();
        const errorBubble = document.createElement('div');
        errorBubble.style.cssText = 'background: rgba(220,38,38,0.05); color: #dc2626; padding: 8px 12px; border-radius: 8px; align-self: flex-start; max-width: 85%;';
        errorBubble.textContent = 'Network error. Could not connect to Gemini Advisor.';
        chatWindow.appendChild(errorBubble);
        chatWindow.scrollTop = chatWindow.scrollHeight;
      } finally {
        chatInput.disabled = false;
        sendBtn.disabled = false;
        chatInput.focus();
      }
    }

    sendBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendMessage();
    });
  }

  renderStats();
  renderRecent();
  renderAI();
  initAIChat();

  // Ad banner visibility logic
  const plan = MM._cache.plan || session.plan || 'free';
  const adBanner = document.getElementById('premiumAdBanner');
  if (adBanner) {
    adBanner.style.display = (plan === 'free') ? 'block' : 'none';
  }
});