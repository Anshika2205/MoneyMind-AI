MM.ready(() => {
  MM.requireAuth();
  MM.initSidebar();

  const modal = document.getElementById('incModal');
  const form = document.getElementById('incForm');
  const titleEl = document.getElementById('incModalTitle');
  const searchEl = document.getElementById('searchInc');

  function openModal(item) {
    if (item) {
      titleEl.textContent = 'Edit Income';
      document.getElementById('incId').value = item.id;
      document.getElementById('incAmount').value = item.amount;
      document.getElementById('incSource').value = item.source;
      document.getElementById('incDate').value = item.date;
      document.getElementById('incNote').value = item.note || '';
    } else {
      titleEl.textContent = 'Add Income';
      form.reset();
      document.getElementById('incId').value = '';
      document.getElementById('incDate').value = MM.todayISO();
    }
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }

  document.getElementById('openAddInc').addEventListener('click', () => openModal());
  document.getElementById('closeIncModal').addEventListener('click', closeModal);
  document.getElementById('cancelInc').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('incId').value;
    const item = {
      id: id || MM.uid(),
      amount: parseFloat(document.getElementById('incAmount').value),
      source: document.getElementById('incSource').value,
      date: document.getElementById('incDate').value,
      note: document.getElementById('incNote').value.trim(),
    };
    if (!item.amount || item.amount <= 0) return MM.toast('Enter a valid amount', 'error');
    if (!item.source) return MM.toast('Pick a source', 'error');
    const all = MM.getIncomes();
    if (id) {
      const idx = all.findIndex(x => x.id === id);
      if (idx >= 0) all[idx] = item;
    } else {
      all.unshift(item);
    }
    MM.saveIncomes(all);
    closeModal();
    MM.toast(id ? 'Income updated' : 'Income added', 'success');
    render();
  });

  function render() {
    const q = searchEl.value.toLowerCase().trim();
    const all = MM.getIncomes();
    const filtered = all.filter(x => !q || (x.note || '').toLowerCase().includes(q) || (x.source || '').toLowerCase().includes(q))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const total = filtered.reduce((s, x) => s + Number(x.amount), 0);
    document.getElementById('incTotal').textContent = MM.fmt(total);

    const body = document.getElementById('incBody');
    const empty = document.getElementById('incEmpty');
    if (!filtered.length) { body.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    body.innerHTML = filtered.map(x => `
      <tr>
        <td><span class="badge-cat green">${x.source}</span></td>
        <td>${x.note || '-'}</td>
        <td>${x.date}</td>
        <td class="right amount-pos">+ ${MM.fmt(x.amount)}</td>
        <td class="right"><div class="row-actions">
          <button data-edit="${x.id}"><i class="fa-solid fa-pen"></i></button>
          <button class="del" data-del="${x.id}"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>
    `).join('');
  }

  document.getElementById('incBody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) {
      const item = MM.getIncomes().find(x => x.id === editBtn.dataset.edit);
      if (item) openModal(item);
    }
    if (delBtn) {
      if (!confirm('Delete this income?')) return;
      MM.saveIncomes(MM.getIncomes().filter(x => x.id !== delBtn.dataset.del));
      MM.toast('Income deleted', 'success');
      render();
    }
  });

  searchEl.addEventListener('input', render);
  render();
});