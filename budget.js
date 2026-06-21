MM.ready(() => {
  MM.requireAuth();
  MM.initSidebar();

  const form = document.getElementById('budgetForm');
  const input = document.getElementById('budgetAmount');
  const bgBudget = document.getElementById('bgBudget');
  const bgSpent = document.getElementById('bgSpent');
  const bgRemain = document.getElementById('bgRemain');
  const bgBar = document.getElementById('bgBar');
  const bgPct = document.getElementById('bgPct');
  const bgAlert = document.getElementById('bgAlert');
  const catBreak = document.getElementById('catBreak');

  function thisMonthExpenses() {
    const m = MM.thisMonth();
    return MM.getExpenses().filter(x => MM.monthOf(x.date) === m);
  }

  function render() {
    const budget = MM.getBudget().amount || 0;
    input.value = budget || '';
    const expenses = thisMonthExpenses();
    const spent = expenses.reduce((s, x) => s + Number(x.amount), 0);
    const remain = Math.max(0, budget - spent);
    const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
    const realPct = budget > 0 ? (spent / budget) * 100 : 0;

    bgBudget.textContent = MM.fmt(budget);
    bgSpent.textContent = MM.fmt(spent);
    bgRemain.textContent = MM.fmt(remain);
    bgBar.style.width = pct + '%';
    bgBar.classList.remove('warn', 'danger');
    if (realPct >= 100) bgBar.classList.add('danger');
    else if (realPct >= 80) bgBar.classList.add('warn');
    bgPct.textContent = `${realPct.toFixed(0)}% used`;

    bgAlert.className = 'alert';
    if (budget === 0) {
      bgAlert.classList.add('hidden');
    } else if (realPct >= 100) {
      bgAlert.classList.remove('hidden');
      bgAlert.classList.add('danger');
      bgAlert.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Budget exceeded by ${MM.fmt(spent - budget)} this month.`;
    } else if (realPct >= 80) {
      bgAlert.classList.remove('hidden');
      bgAlert.classList.add('warn');
      bgAlert.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> You've used ${realPct.toFixed(0)}% of your budget. Spend mindfully.`;
    } else {
      bgAlert.classList.remove('hidden');
      bgAlert.classList.add('ok');
      bgAlert.innerHTML = `<i class="fa-solid fa-circle-check"></i> On track! ${MM.fmt(remain)} remaining for the month.`;
    }

    // Category breakdown
    const byCat = {};
    expenses.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount); });
    const totalCat = Object.values(byCat).reduce((s, v) => s + v, 0);
    const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    if (!rows.length) {
      catBreak.innerHTML = '<p class="muted">No expenses logged for this month yet.</p>';
      return;
    }
    catBreak.innerHTML = rows.map(([cat, val]) => {
      const p = totalCat ? (val / totalCat) * 100 : 0;
      return `<div class="cat-row">
        <div class="cat-row-head"><strong>${cat}</strong><span>${MM.fmt(val)} • ${p.toFixed(0)}%</span></div>
        <div class="progress"><div class="progress-bar" style="width:${p}%"></div></div>
      </div>`;
    }).join('');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = parseFloat(input.value);
    if (isNaN(v) || v < 0) return MM.toast('Enter a valid amount', 'error');
    MM.saveBudget({ amount: v });
    MM.toast('Budget saved', 'success');
    render();
  });

  render();
});