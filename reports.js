MM.ready(() => {
  MM.requireAuth();
  MM.initSidebar();

  const COLORS = ['#2563eb', '#0b1220', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0ea5e9', '#db2777'];

  function lastNMonths(n) {
    const arr = [];
    const d = new Date();
    d.setDate(1);
    for (let i = n - 1; i >= 0; i--) {
      const dd = new Date(d.getFullYear(), d.getMonth() - i, 1);
      arr.push(dd.toISOString().slice(0, 7));
    }
    return arr;
  }

  function drawPie() {
    const canvas = document.getElementById('pieChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const legend = document.getElementById('pieLegend');
    const expenses = MM.getExpenses();
    const byCat = {};
    expenses.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount); });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((s, [, v]) => s + v, 0);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2, cy = canvas.height / 2, r = Math.min(cx, cy) - 12;

    if (!total) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px Plus Jakarta Sans';
      ctx.textAlign = 'center';
      ctx.fillText('No expenses to show', cx, cy);
      legend.innerHTML = '<p class="muted small">Add expenses to see breakdown.</p>';
      return;
    }

    let start = -Math.PI / 2;
    entries.forEach(([cat, val], i) => {
      const slice = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      start += slice;
    });
    // donut hole
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#fff';
    ctx.fill();
    ctx.fillStyle = getComputedStyle(document.body).color;
    ctx.textAlign = 'center';
    ctx.font = '600 16px Plus Jakarta Sans';
    ctx.fillText(MM.fmt(total), cx, cy);
    ctx.font = '12px Plus Jakarta Sans';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Total expenses', cx, cy + 18);

    legend.innerHTML = entries.map(([cat, val], i) => `
      <div class="legend-item">
        <span class="legend-dot" style="background:${COLORS[i % COLORS.length]}"></span>
        <span>${cat}</span>
        <span class="legend-amt">${MM.fmt(val)}</span>
      </div>
    `).join('');
  }

  function drawBar() {
    const canvas = document.getElementById('barChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const months = lastNMonths(6);
    const incData = months.map(m => MM.getIncomes().filter(x => MM.monthOf(x.date) === m).reduce((s, x) => s + Number(x.amount), 0));
    const expData = months.map(m => MM.getExpenses().filter(x => MM.monthOf(x.date) === m).reduce((s, x) => s + Number(x.amount), 0));
    const max = Math.max(...incData, ...expData, 1);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const W = canvas.width, H = canvas.height;
    const padL = 50, padR = 20, padT = 20, padB = 40;
    const chartW = W - padL - padR, chartH = H - padT - padB;
    const groupW = chartW / months.length;
    const barW = groupW / 3;

    // grid
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8'; ctx.font = '11px Plus Jakarta Sans'; ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH / 4) * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      const val = max * (1 - i / 4);
      ctx.fillText(MM.fmt(val).replace(/(\.\d+)/, ''), padL - 6, y + 4);
    }

    months.forEach((m, i) => {
      const gx = padL + i * groupW;
      const incH = (incData[i] / max) * chartH;
      const expH = (expData[i] / max) * chartH;
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(gx + groupW / 2 - barW - 4, padT + chartH - incH, barW, incH);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(gx + groupW / 2 + 4, padT + chartH - expH, barW, expH);
      ctx.fillStyle = '#6b7280'; ctx.textAlign = 'center'; ctx.font = '11px Plus Jakarta Sans';
      ctx.fillText(m.slice(5), gx + groupW / 2, H - 20);
    });
    // Legend
    ctx.fillStyle = '#16a34a'; ctx.fillRect(padL, H - 12, 10, 10);
    ctx.fillStyle = '#6b7280'; ctx.textAlign = 'left'; ctx.fillText('Income', padL + 14, H - 3);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(padL + 80, H - 12, 10, 10);
    ctx.fillStyle = '#6b7280'; ctx.fillText('Expense', padL + 94, H - 3);
  }

  function drawTrend() {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const months = lastNMonths(6);
    const data = months.map(m => MM.getExpenses().filter(x => MM.monthOf(x.date) === m).reduce((s, x) => s + Number(x.amount), 0));
    const max = Math.max(...data, 1);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const W = canvas.width, H = canvas.height;
    const padL = 50, padR = 20, padT = 20, padB = 30;
    const chartW = W - padL - padR, chartH = H - padT - padB;
    const stepX = chartW / (months.length - 1);

    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8'; ctx.font = '11px Plus Jakarta Sans'; ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH / 4) * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillText(MM.fmt(max * (1 - i / 4)).replace(/(\.\d+)/, ''), padL - 6, y + 4);
    }

    // area
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = padL + i * stepX;
      const y = padT + chartH - (v / max) * chartH;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.lineTo(padL + (months.length - 1) * stepX, padT + chartH);
    ctx.lineTo(padL, padT + chartH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, padT, 0, padT + chartH);
    grad.addColorStop(0, 'rgba(37,99,235,.35)');
    grad.addColorStop(1, 'rgba(37,99,235,0)');
    ctx.fillStyle = grad;
    ctx.fill();

    // line
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = padL + i * stepX;
      const y = padT + chartH - (v / max) * chartH;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5; ctx.stroke();

    // dots & labels
    data.forEach((v, i) => {
      const x = padL + i * stepX;
      const y = padT + chartH - (v / max) * chartH;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb'; ctx.fill();
      ctx.fillStyle = '#6b7280'; ctx.textAlign = 'center'; ctx.font = '11px Plus Jakarta Sans';
      ctx.fillText(months[i].slice(5), x, H - 10);
    });
  }

  function drawCatTable() {
    const host = document.getElementById('catTable');
    if (!host) return;
    const expenses = MM.getExpenses();
    const byCat = {};
    expenses.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount); });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    if (!entries.length) { host.innerHTML = '<p class="muted">No expenses to analyse.</p>'; return; }
    const total = entries.reduce((s, [, v]) => s + v, 0);
    host.innerHTML = entries.map(([cat, val]) => `
      <div class="cat-line"><strong>${cat}</strong><span>${MM.fmt(val)} • ${((val / total) * 100).toFixed(1)}%</span></div>
    `).join('');
  }

  // CSV Export logic
  const exportBtn = document.getElementById('exportReportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const plan = MM._cache.plan || 'free';
      if (plan === 'free') {
        MM.toast('CSV Exporting is a premium feature. Upgrade to Pro/Business to download reports!', 'error');
        setTimeout(() => {
          if (confirm('Would you like to upgrade your plan to unlock CSV downloads?')) {
            window.location.href = 'settings.html';
          }
        }, 1000);
        return;
      }

      // Generate CSV content
      const expenses = MM.getExpenses();
      const incomes = MM.getIncomes();

      let csvContent = "Type,Category/Source,Amount,Date,Note\n";

      expenses.forEach(e => {
        csvContent += `Expense,"${e.category}",${e.amount},${e.date},"${e.note || ''}"\n`;
      });
      incomes.forEach(i => {
        csvContent += `Income,"${i.source}",${i.amount},${i.date},"${i.note || ''}"\n`;
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `moneymind_report_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      MM.toast('CSV report downloaded successfully!', 'success');
    });
  }

  // PDF Print / Download logic
  const printBtn = document.getElementById('printReportBtn');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      const plan = MM._cache.plan || 'free';
      if (plan === 'free') {
        MM.toast('PDF Exporting is a premium feature. Upgrade to Pro/Business to download reports!', 'error');
        setTimeout(() => {
          if (confirm('Would you like to upgrade your plan to unlock PDF downloads?')) {
            window.location.href = 'settings.html';
          }
        }, 1000);
        return;
      }
      
      // Trigger native browser print dialog, optimized by print media queries
      window.print();
    });
  }

  // AI Forecasting
  function renderAIForecast() {
    const host = document.getElementById('aiForecastArea');
    if (!host) return;

    const plan = MM._cache.plan || 'free';
    if (plan === 'free') {
      host.innerHTML = `
        <div style="text-align: center; padding: 20px; background: rgba(37,99,235,0.02); border-radius: var(--radius-md); border: 1px dashed var(--line);">
          <p style="font-weight: 600; margin-bottom: 8px;"><i class="fa-solid fa-lock" style="color: #dc2626;"></i> AI Expense Forecasting is Locked</p>
          <p class="muted small" style="margin-bottom: 15px;">Unlock next month predictive spending forecasts and savings alerts by upgrading.</p>
          <a href="settings.html" class="btn btn-primary btn-sm" style="display:inline-block; font-size:12px; padding:6px 12px; text-decoration:none;"><i class="fa-solid fa-gem"></i> Upgrade to Pro</a>
        </div>
      `;
      return;
    }

    const expenses = MM.getExpenses();
    const incomes = MM.getIncomes();

    if (expenses.length < 3) {
      host.innerHTML = '<p class="muted">Add at least 3 expenses across past dates to calculate your AI monthly spending forecast.</p>';
      return;
    }

    const dates = expenses.map(x => new Date(x.date).getTime());
    const minDate = Math.min(...dates);
    const maxDate = Math.max(...dates);
    
    const diffDays = Math.max(1, Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)));
    const totalExp = expenses.reduce((s, x) => s + Number(x.amount), 0);
    const dailyAvg = totalExp / diffDays;
    const projectedMonthly = dailyAvg * 30;

    const totalInc = incomes.reduce((s, x) => s + Number(x.amount), 0);
    const avgMonthlyIncome = incomes.length ? (totalInc / Math.max(1, incomes.length)) * 2 : 0;

    let insightType = 'fa-solid fa-circle-check';
    let insightColor = '#16a34a';
    let msg = `Based on your logging habits over the past ${diffDays} days, your projected next month expenditure is <strong>${MM.fmt(projectedMonthly)}</strong>.`;

    if (projectedMonthly > avgMonthlyIncome && avgMonthlyIncome > 0) {
      insightType = 'fa-solid fa-triangle-exclamation';
      insightColor = '#d97706';
      msg += ` <br/><span style="color:#d97706; font-weight:600;"><i class="fa-solid fa-circle-exclamation"></i> Warning: Your projected expenses exceed your average monthly income. Consider tightening your budget.</span>`;
    } else if (avgMonthlyIncome > 0) {
      msg += ` This is within your average earnings. You are on track to save at least <strong>${MM.fmt(Math.max(0, avgMonthlyIncome - projectedMonthly))}</strong> next month!`;
    }

    host.innerHTML = `
      <div style="display: flex; gap: 15px; align-items: flex-start; padding: 15px; border-radius: var(--radius-md); border: 1px solid var(--line); background: rgba(37,99,235,0.03);">
        <i class="${insightType}" style="font-size: 24px; color: ${insightColor}; margin-top: 3px;"></i>
        <div style="font-size: 14px; line-height: 1.5; color: var(--text-main);">${msg}</div>
      </div>
    `;
  }

  drawPie();
  drawBar();
  drawTrend();
  drawCatTable();
  renderAIForecast();
  window.addEventListener('resize', () => { drawPie(); drawBar(); drawTrend(); });
});