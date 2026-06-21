MM.ready(() => {
  MM.requireAuth();
  MM.initSidebar();

  const modal = document.getElementById('expModal');
  const form = document.getElementById('expForm');
  const titleEl = document.getElementById('expModalTitle');
  const searchEl = document.getElementById('searchExp');
  const filterEl = document.getElementById('filterCat');

  function openModal(item) {
    if (item) {
      titleEl.textContent = 'Edit Expense';
      document.getElementById('expId').value = item.id;
      document.getElementById('expAmount').value = item.amount;
      document.getElementById('expCategory').value = item.category;
      document.getElementById('expDate').value = item.date;
      document.getElementById('expNote').value = item.note || '';
    } else {
      titleEl.textContent = 'Add Expense';
      form.reset();
      document.getElementById('expId').value = '';
      document.getElementById('expDate').value = MM.todayISO();
    }
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }

  document.getElementById('openAddExpense').addEventListener('click', () => openModal());
  document.getElementById('closeExpModal').addEventListener('click', closeModal);
  document.getElementById('cancelExp').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('expId').value;
    const item = {
      id: id || MM.uid(),
      amount: parseFloat(document.getElementById('expAmount').value),
      category: document.getElementById('expCategory').value,
      date: document.getElementById('expDate').value,
      note: document.getElementById('expNote').value.trim(),
    };
    if (!item.amount || item.amount <= 0) return MM.toast('Enter a valid amount', 'error');
    if (!item.category) return MM.toast('Pick a category', 'error');
    const all = MM.getExpenses();
    if (id) {
      const idx = all.findIndex(x => x.id === id);
      if (idx >= 0) all[idx] = item;
    } else {
      all.unshift(item);
    }
    MM.saveExpenses(all);
    closeModal();
    MM.toast(id ? 'Expense updated' : 'Expense added', 'success');
    render();
  });

  function render() {
    const q = searchEl.value.toLowerCase().trim();
    const cat = filterEl.value;
    const all = MM.getExpenses();
    const filtered = all.filter(x => {
      const matchQ = !q || (x.note || '').toLowerCase().includes(q) || (x.category || '').toLowerCase().includes(q);
      const matchC = !cat || x.category === cat;
      return matchQ && matchC;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const total = filtered.reduce((s, x) => s + Number(x.amount), 0);
    document.getElementById('expTotal').textContent = MM.fmt(total);

    const body = document.getElementById('expBody');
    const empty = document.getElementById('expEmpty');
    if (!filtered.length) { body.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    body.innerHTML = filtered.map(x => `
      <tr>
        <td><span class="badge-cat">${x.category}</span></td>
        <td>${x.note || '-'}</td>
        <td>${x.date}</td>
        <td class="right amount-neg">- ${MM.fmt(x.amount)}</td>
        <td class="right"><div class="row-actions">
          <button data-edit="${x.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="del" data-del="${x.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>
    `).join('');
  }

  document.getElementById('expBody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) {
      const item = MM.getExpenses().find(x => x.id === editBtn.dataset.edit);
      if (item) openModal(item);
    }
    if (delBtn) {
      if (!confirm('Delete this expense?')) return;
      MM.saveExpenses(MM.getExpenses().filter(x => x.id !== delBtn.dataset.del));
      MM.toast('Expense deleted', 'success');
      render();
    }
  });

  searchEl.addEventListener('input', render);
  filterEl.addEventListener('change', render);
  render();
});