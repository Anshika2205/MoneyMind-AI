MM.ready(() => {
  MM.requireAuth();
  MM.initSidebar();

  const modal = document.getElementById('goalModal');
  const form = document.getElementById('goalForm');
  const grid = document.getElementById('goalsGrid');
  const empty = document.getElementById('goalsEmpty');
  const titleEl = document.getElementById('goalModalTitle');

  function openModal(item) {
    if (item) {
      titleEl.textContent = 'Edit Goal';
      document.getElementById('goalId').value = item.id;
      document.getElementById('goalName').value = item.name;
      document.getElementById('goalTarget').value = item.target;
      document.getElementById('goalCurrent').value = item.current;
      document.getElementById('goalDate').value = item.targetDate || '';
    } else {
      titleEl.textContent = 'New Goal';
      form.reset();
      document.getElementById('goalId').value = '';
      document.getElementById('goalCurrent').value = '0';
    }
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }

  document.getElementById('openAddGoal').addEventListener('click', () => openModal());
  document.getElementById('closeGoalModal').addEventListener('click', closeModal);
  document.getElementById('cancelGoal').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('goalId').value;
    const item = {
      id: id || MM.uid(),
      name: document.getElementById('goalName').value.trim(),
      target: parseFloat(document.getElementById('goalTarget').value),
      current: parseFloat(document.getElementById('goalCurrent').value) || 0,
      targetDate: document.getElementById('goalDate').value,
    };
    if (!item.name) return MM.toast('Goal name required', 'error');
    if (!item.target || item.target <= 0) return MM.toast('Target must be positive', 'error');
    const all = MM.getGoals();
    if (id) {
      const idx = all.findIndex(x => x.id === id);
      if (idx >= 0) all[idx] = item;
    } else {
      all.unshift(item);
    }
    MM.saveGoals(all);
    closeModal();
    MM.toast(id ? 'Goal updated' : 'Goal added', 'success');
    render();
  });

  function render() {
    const all = MM.getGoals();
    if (!all.length) { grid.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    grid.innerHTML = all.map(g => {
      const pct = g.target ? Math.min(100, (g.current / g.target) * 100) : 0;
      const done = pct >= 100;
      return `<div class="goal-card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3>${g.name}</h3>
          <span class="goal-pct ${done ? 'done' : ''}">${pct.toFixed(0)}%</span>
        </div>
        <div class="goal-progress"><span class="${done ? 'done' : ''}" style="width:${pct}%"></span></div>
        <div class="goal-meta"><span>Saved <strong>${MM.fmt(g.current)}</strong></span><span>of <strong>${MM.fmt(g.target)}</strong></span></div>
        ${g.targetDate ? `<div class="goal-meta"><span>Target date</span><strong>${g.targetDate}</strong></div>` : ''}
        ${done ? '<div class="alert ok" style="margin:0"><i class="fa-solid fa-circle-check"></i> Goal completed!</div>' : ''}
        <div class="goal-actions">
          <button class="btn btn-outline" data-add="${g.id}"><i class="fa-solid fa-plus"></i> Add savings</button>
          <button class="btn btn-ghost" data-edit="${g.id}"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn-ghost" data-del="${g.id}" style="color:var(--red)"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`;
    }).join('');
  }

  grid.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    const addBtn = e.target.closest('[data-add]');
    if (editBtn) {
      const item = MM.getGoals().find(x => x.id === editBtn.dataset.edit);
      if (item) openModal(item);
    }
    if (delBtn) {
      if (!confirm('Delete this goal?')) return;
      MM.saveGoals(MM.getGoals().filter(x => x.id !== delBtn.dataset.del));
      MM.toast('Goal deleted', 'success');
      render();
    }
    if (addBtn) {
      const amt = prompt('Add savings amount (₹):');
      const v = parseFloat(amt);
      if (!v || v <= 0) return;
      const all = MM.getGoals();
      const idx = all.findIndex(x => x.id === addBtn.dataset.add);
      if (idx >= 0) {
        all[idx].current = Number(all[idx].current) + v;
        MM.saveGoals(all);
        MM.toast(`Added ${MM.fmt(v)}`, 'success');
        render();
      }
    }
  });

  render();
});