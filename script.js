/* ==========================================
   DZ — FINANÇAS PESSOAIS
   script.js — App Logic & Interactivity
   ========================================== */

'use strict';

// ==========================================
// STATE & CONSTANTS
// ==========================================

const STORAGE_KEY = 'dz_data';

const CATEGORY_LABELS = {
  salario: '💼 Salário',
  freelance: '💻 Freelance',
  investimento: '📈 Investimento',
  presente: '🎁 Presente',
  'outros-entrada': '✨ Outros',
  alimentacao: '🍽️ Alimentação',
  transporte: '🚌 Transporte',
  moradia: '🏠 Moradia',
  saude: '🏥 Saúde',
  educacao: '📚 Educação',
  lazer: '🎮 Lazer',
  roupas: '👕 Roupas',
  assinaturas: '📱 Assinaturas',
  'outros-saida': '📦 Outros',
  meta: '🎯 Meta',
};

const CATEGORY_ICONS = {
  salario: '💼', freelance: '💻', investimento: '📈', presente: '🎁', 'outros-entrada': '✨',
  alimentacao: '🍽️', transporte: '🚌', moradia: '🏠', saude: '🏥',
  educacao: '📚', lazer: '🎮', roupas: '👕', assinaturas: '📱', 'outros-saida': '📦',
  meta: '🎯',
};

const CHART_COLORS = [
  '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#f97316', '#ec4899', '#10b981', '#6366f1',
];

let state = loadState();
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let currentMonthPlan = new Date().getMonth();
let currentYearPlan = new Date().getFullYear();
let activeFilter = 'all';
let editingGoalId = null;
let categoryChart = null;
let balanceChart = null;
let toastTimer = null;

// ==========================================
// PERSISTENCE
// ==========================================

function loadState() {
  const defaults = { transactions: [], goals: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return defaults;
    const transactions = Array.isArray(parsed.transactions)
      ? parsed.transactions.filter(t =>
          t && typeof t === 'object'
          && typeof t.id === 'string'
          && (t.type === 'income' || t.type === 'expense')
          && typeof t.description === 'string'
          && typeof t.amount === 'number' && isFinite(t.amount) && t.amount > 0
          && typeof t.category === 'string'
          && typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
        )
      : [];
    const goals = Array.isArray(parsed.goals)
      ? parsed.goals.filter(g =>
          g && typeof g === 'object'
          && typeof g.id === 'string'
          && typeof g.name === 'string'
          && typeof g.target === 'number' && isFinite(g.target) && g.target > 0
          && typeof g.current === 'number' && isFinite(g.current) && g.current >= 0
        )
      : [];
    return { transactions, goals };
  } catch (e) { /* ignore */ }
  return defaults;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    showToast('Erro ao salvar dados.', 'error');
  }
}

// ==========================================
// HELPERS
// ==========================================

function fmt(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function monthName(m, y) {
  const names = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                 'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  return `${names[m]} ${y}`;
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function txMonthKey(tx) {
  const d = new Date(tx.date + 'T00:00:00');
  return `${d.getFullYear()}-${d.getMonth()}`;
}

function filterByMonth(txs, month, year) {
  return txs.filter(tx => {
    const d = new Date(tx.date + 'T00:00:00');
    return d.getMonth() === month && d.getFullYear() === year;
  });
}

function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2800);
}

// ==========================================
// SPLASH SCREEN
// ==========================================

window.addEventListener('load', () => {
  setTimeout(() => {
    document.getElementById('app').classList.remove('hidden');
    renderAll();
  }, 2100);
});

// ==========================================
// NAVIGATION
// ==========================================

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    navigateTo(page);
  });
});

function navigateTo(page) {
  // Update nav buttons
  document.querySelectorAll('.nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.page === page);
  });
  // Update pages
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
  });
  const target = document.getElementById(`page-${page}`);
  if (target) {
    target.classList.add('active');
    // Re-trigger animation
    target.style.animation = 'none';
    target.offsetHeight; // reflow
    target.style.animation = '';
  }
  // Specific renders
  if (page === 'transactions') renderTransactionList();
  if (page === 'goals') renderGoals();
  if (page === 'plan') renderPlan();
  if (page === 'dashboard') renderDashboard();
}

// "See all" link
document.getElementById('seeAllBtn').addEventListener('click', () => navigateTo('transactions'));

// ==========================================
// MONTH NAVIGATION — DASHBOARD
// ==========================================

document.getElementById('prevMonth').addEventListener('click', () => {
  currentMonth--;
  if (currentMonth < 0) { currentMonth = 11; currentYear--; }
  updateMonthLabel();
  renderDashboard();
});

document.getElementById('nextMonth').addEventListener('click', () => {
  currentMonth++;
  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
  updateMonthLabel();
  renderDashboard();
});

function updateMonthLabel() {
  document.getElementById('monthLabel').textContent = monthName(currentMonth, currentYear);
}

// ==========================================
// MONTH NAVIGATION — PLAN
// ==========================================

document.getElementById('prevMonthPlan').addEventListener('click', () => {
  currentMonthPlan--;
  if (currentMonthPlan < 0) { currentMonthPlan = 11; currentYearPlan--; }
  document.getElementById('monthLabelPlan').textContent = monthName(currentMonthPlan, currentYearPlan);
  renderPlan();
});

document.getElementById('nextMonthPlan').addEventListener('click', () => {
  currentMonthPlan++;
  if (currentMonthPlan > 11) { currentMonthPlan = 0; currentYearPlan++; }
  document.getElementById('monthLabelPlan').textContent = monthName(currentMonthPlan, currentYearPlan);
  renderPlan();
});

// ==========================================
// TRANSACTION MODAL
// ==========================================

function openTransactionModal(type = 'income') {
  editingTxId = null;
  setTransactionType(type);
  // Set today as default date
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('txDate').value = today;
  document.getElementById('txDescription').value = '';
  document.getElementById('txAmount').value = '';
  document.getElementById('txCategory').value = '';
  document.getElementById('submitTransaction').innerHTML = '<i class="fa-solid fa-check"></i> Salvar';
  document.getElementById('transactionModal').classList.add('open');
  setTimeout(() => document.getElementById('txDescription').focus(), 400);
}

function closeTransactionModal() {
  document.getElementById('transactionModal').classList.remove('open');
  resetTransactionModal();
}

function setTransactionType(type) {
  const isIncome = type === 'income';
  document.getElementById('typeIncome').classList.toggle('active', isIncome);
  document.getElementById('typeExpense').classList.toggle('active', !isIncome);
  document.getElementById('modalTitle').textContent = isIncome ? 'Nova Receita' : 'Nova Despesa';
}

document.getElementById('quickIncomeBtn').addEventListener('click', () => openTransactionModal('income'));
document.getElementById('quickExpenseBtn').addEventListener('click', () => openTransactionModal('expense'));
document.getElementById('closeTransactionModal').addEventListener('click', closeTransactionModal);
document.getElementById('transactionModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeTransactionModal();
});

document.getElementById('typeIncome').addEventListener('click', () => setTransactionType('income'));
document.getElementById('typeExpense').addEventListener('click', () => setTransactionType('expense'));

document.getElementById('submitTransaction').addEventListener('click', () => {
  const desc = document.getElementById('txDescription').value.trim();
  const amount = parseFloat(document.getElementById('txAmount').value);
  const category = document.getElementById('txCategory').value;
  const date = document.getElementById('txDate').value;
  const isIncome = document.getElementById('typeIncome').classList.contains('active');

  // Validation
  if (!desc) { showToast('Informe uma descrição.', 'error'); return; }
  if (!amount || amount <= 0) { showToast('Informe um valor válido.', 'error'); return; }
  if (!category) { showToast('Selecione uma categoria.', 'error'); return; }
  if (!date) { showToast('Informe a data.', 'error'); return; }

  if (editingTxId) {
    // EDIT MODE — update existing transaction in place
    const idx = state.transactions.findIndex(t => t.id === editingTxId);
    if (idx !== -1) {
      state.transactions[idx] = {
        ...state.transactions[idx],
        type: isIncome ? 'income' : 'expense',
        description: desc,
        amount,
        category,
        date,
      };
    }
    saveState();
    closeTransactionModal();
    showToast('✏️ Transação atualizada!', 'success');
    renderAll();
  } else {
    // CREATE MODE — add new transaction
    const tx = {
      id: uid(),
      type: isIncome ? 'income' : 'expense',
      description: desc,
      amount,
      category,
      date,
    };
    state.transactions.unshift(tx);
    saveState();
    closeTransactionModal();
    showToast(isIncome ? '💰 Receita adicionada!' : '💸 Despesa registrada!', 'success');
    renderAll();
  }
});

// ==========================================
// DELETE TRANSACTION
// ==========================================

function deleteTransaction(id) {
  const tx = state.transactions.find(t => t.id === id);
  if (!tx) return;

  // If this is a goal transfer, reverse the goal amount
  if (tx.isGoalTransfer && tx.goalId) {
    const goal = state.goals.find(g => g.id === tx.goalId);
    if (goal) {
      goal.current = parseFloat(Math.max(0, goal.current - tx.amount).toFixed(2));
    }
  }

  state.transactions = state.transactions.filter(t => t.id !== id);
  saveState();
  showToast('Transação removida.', 'info');
  renderAll();
}

// ==========================================
// EDIT TRANSACTION
// ==========================================

let editingTxId = null;

function openEditTransaction(id) {
  const tx = state.transactions.find(t => t.id === id);
  if (!tx) return;

  // Goal transfers are not editable — they're internal records
  if (tx.isGoalTransfer) {
    showToast('Transferências de meta não podem ser editadas. Apague e refaça.', 'info');
    return;
  }

  editingTxId = id;
  setTransactionType(tx.type);
  document.getElementById('txDescription').value = tx.description;
  document.getElementById('txAmount').value = tx.amount;
  document.getElementById('txCategory').value = tx.category;
  document.getElementById('txDate').value = tx.date;
  document.getElementById('modalTitle').textContent = tx.type === 'income' ? 'Editar Receita' : 'Editar Despesa';
  document.getElementById('submitTransaction').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
  document.getElementById('transactionModal').classList.add('open');
}

function resetTransactionModal() {
  editingTxId = null;
  document.getElementById('submitTransaction').innerHTML = '<i class="fa-solid fa-check"></i> Salvar';
}

// ==========================================
// GOAL MODAL
// ==========================================

document.getElementById('addGoalBtn').addEventListener('click', () => {
  document.getElementById('goalName').value = '';
  document.getElementById('goalTarget').value = '';
  document.getElementById('goalCurrent').value = '';
  document.getElementById('goalEmoji').value = '';
  document.getElementById('goalModal').classList.add('open');
  setTimeout(() => document.getElementById('goalName').focus(), 400);
});

document.getElementById('closeGoalModal').addEventListener('click', () => {
  document.getElementById('goalModal').classList.remove('open');
});
document.getElementById('goalModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) document.getElementById('goalModal').classList.remove('open');
});

document.getElementById('submitGoal').addEventListener('click', () => {
  const name = document.getElementById('goalName').value.trim();
  const target = parseFloat(document.getElementById('goalTarget').value);
  const current = parseFloat(document.getElementById('goalCurrent').value) || 0;
  const emoji = document.getElementById('goalEmoji').value.trim() || '🎯';

  if (!name) { showToast('Dê um nome à meta.', 'error'); return; }
  if (!target || target <= 0) { showToast('Informe o valor total da meta.', 'error'); return; }
  if (current > target) { showToast('Valor guardado não pode ser maior que a meta.', 'error'); return; }

  const goal = { id: uid(), name, target, current, emoji };
  state.goals.push(goal);
  saveState();
  document.getElementById('goalModal').classList.remove('open');
  showToast('🎯 Meta criada com sucesso!', 'success');
  renderGoals();
});

// ==========================================
// ADD TO GOAL MODAL
// ==========================================

document.getElementById('closeAddGoalModal').addEventListener('click', () => {
  document.getElementById('addGoalModal').classList.remove('open');
  editingGoalId = null;
});
document.getElementById('addGoalModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) { document.getElementById('addGoalModal').classList.remove('open'); editingGoalId = null; }
});

// ── Core balance helpers ──

/**
 * Computes the total available balance across ALL transactions.
 * Income - Expenses (which already includes goal transfers as expense-type tx).
 */
function computeTotalBalance() {
  const income = state.transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = state.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  return income - expense;
}

/**
 * Validates if amount can be transferred to a goal.
 * Returns { ok: true } or { ok: false, reason: string }
 */
function validateGoalTransfer(amount) {
  if (!amount || amount <= 0) return { ok: false, reason: 'Informe um valor válido.' };
  const available = computeTotalBalance();
  if (amount > available) {
    return {
      ok: false,
      reason: `Saldo insuficiente para adicionar à meta. Disponível: ${fmt(available)}`,
    };
  }
  return { ok: true };
}

/**
 * Transfers amount from balance to goal:
 * - Caps at remaining goal amount
 * - Creates an expense transaction as internal record
 * - Updates goal.current
 */
function transferToGoal(goalId, requestedAmount) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return false;

  const validation = validateGoalTransfer(requestedAmount);
  if (!validation.ok) {
    showToast(validation.reason, 'error');
    return false;
  }

  // Cap at what the goal still needs
  const remaining = goal.target - goal.current;
  const amount = Math.min(requestedAmount, remaining);

  // Update goal
  goal.current = parseFloat((goal.current + amount).toFixed(2));

  // Register as expense transaction (internal transfer)
  const today = new Date().toISOString().split('T')[0];
  const tx = {
    id: uid(),
    type: 'expense',
    description: `Transferência para meta: ${goal.name}`,
    amount,
    category: 'meta',
    date: today,
    isGoalTransfer: true,
    goalId: goalId,
  };
  state.transactions.unshift(tx);

  saveState();
  return true;
}

document.getElementById('submitAddGoal').addEventListener('click', () => {
  const amount = parseFloat(document.getElementById('goalAddAmount').value);

  const validation = validateGoalTransfer(amount);
  if (!validation.ok) {
    showToast(validation.reason, 'error');
    return;
  }

  const goal = state.goals.find(g => g.id === editingGoalId);
  if (!goal) return;

  // Check if goal is already complete
  if (goal.current >= goal.target) {
    showToast('Esta meta já foi concluída! 🎉', 'info');
    return;
  }

  const success = transferToGoal(editingGoalId, amount);
  if (success) {
    document.getElementById('addGoalModal').classList.remove('open');
    editingGoalId = null;

    // Visual feedback with balance pulse
    pulseBalance();
    showToast('✅ Valor adicionado à meta!', 'success');
    renderAll();
  }
});

function openAddToGoal(id) {
  editingGoalId = id;
  const goal = state.goals.find(g => g.id === id);
  document.getElementById('addGoalTitle').textContent = `Adicionar — ${goal.name}`;
  document.getElementById('goalAddAmount').value = '';

  // Show available balance
  const available = computeTotalBalance();
  document.getElementById('availableBalanceValue').textContent = fmt(Math.max(0, available));

  document.getElementById('addGoalModal').classList.add('open');
  setTimeout(() => document.getElementById('goalAddAmount').focus(), 400);
}

/**
 * Briefly animates the balance display to signal it changed.
 */
function pulseBalance() {
  const el = document.getElementById('balanceDisplay');
  el.classList.add('balance-pulse');
  setTimeout(() => el.classList.remove('balance-pulse'), 700);
}

function deleteGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id);
  saveState();
  showToast('Meta removida.', 'info');
  renderGoals();
}

// ==========================================
// RENDER: DASHBOARD
// ==========================================

function renderDashboard() {
  const monthTxs = filterByMonth(state.transactions, currentMonth, currentYear);
  const totalIncome = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  // Balance display with color
  const balEl = document.getElementById('balanceDisplay');
  balEl.textContent = fmt(balance);
  balEl.style.color = balance < 0 ? 'var(--red)' : '#fff';

  document.getElementById('totalIncomeDisplay').textContent = fmt(totalIncome);
  document.getElementById('totalExpenseDisplay').textContent = fmt(totalExpense);

  // Recent transactions (last 5)
  renderTransactionItems(document.getElementById('recentList'), monthTxs.slice(0, 5));

  // Charts
  renderCategoryChart(monthTxs);
  renderBalanceChart();
}

// ==========================================
// RENDER: TRANSACTION LIST (Full)
// ==========================================

function renderTransactionList() {
  let txs = [...state.transactions];
  if (activeFilter === 'income') txs = txs.filter(t => t.type === 'income');
  if (activeFilter === 'expense') txs = txs.filter(t => t.type === 'expense');
  renderTransactionItems(document.getElementById('fullList'), txs);
}

function renderTransactionItems(container, txs) {
  if (!txs.length) {
    container.innerHTML = `<div class="empty-state">
      <i class="fa-solid fa-receipt"></i>
      <p>Nenhuma transação encontrada.</p>
    </div>`;
    return;
  }
  container.innerHTML = txs.map((tx, i) => `
    <div class="tx-item${tx.isGoalTransfer ? ' goal-transfer' : ''}" style="animation-delay:${i * 40}ms">
      <div class="tx-icon ${escAttr(tx.type)}">${escHtml(CATEGORY_ICONS[tx.category] || (tx.type === 'income' ? '💰' : '💸'))}</div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(tx.description)}</div>
        <div class="tx-meta">
          <span>${escHtml(fmtDate(tx.date))}</span>
          <span class="tx-cat-badge${tx.isGoalTransfer ? ' meta-badge' : ''}">${escHtml(CATEGORY_LABELS[tx.category] || tx.category)}</span>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${escAttr(tx.type)}">${tx.type === 'income' ? '+' : '-'}${fmt(tx.amount)}</span>
        <div class="tx-actions">
          ${!tx.isGoalTransfer ? `<button class="tx-edit" data-action="edit-tx" data-id="${escAttr(tx.id)}" aria-label="Editar">
            <i class="fa-solid fa-pen"></i>
          </button>` : ''}
          <button class="tx-delete" data-action="delete-tx" data-id="${escAttr(tx.id)}" aria-label="Remover">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function escAttr(str) {
  return String(str).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ==========================================
// RENDER: GOALS
// ==========================================

function renderGoals() {
  const list = document.getElementById('goalsList');
  if (!state.goals.length) {
    list.innerHTML = `<div class="empty-state">
      <i class="fa-solid fa-bullseye"></i>
      <p>Nenhuma meta criada ainda.<br/>Defina seus objetivos financeiros!</p>
    </div>`;
    return;
  }
  list.innerHTML = state.goals.map((g, i) => {
    const pct = Math.min(100, (g.current / g.target) * 100);
    const remaining = g.target - g.current;
    const complete = pct >= 100;
    return `
      <div class="goal-card" style="animation-delay:${i * 60}ms">
        <div class="goal-header">
          <div class="goal-title-row">
            <span class="goal-emoji">${escHtml(g.emoji || '🎯')}</span>
            <span class="goal-name">${escHtml(g.name)}</span>
          </div>
          <div class="goal-actions">
            <button class="goal-action-btn" data-action="add-to-goal" data-id="${escAttr(g.id)}" title="Adicionar valor">
              <i class="fa-solid fa-plus"></i>
            </button>
            <button class="goal-action-btn del" data-action="delete-goal" data-id="${escAttr(g.id)}" title="Remover meta">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>
        <div class="goal-amounts">
          <span class="goal-current">${fmt(g.current)}</span>
          <span class="goal-sep">de</span>
          <span class="goal-target">${fmt(g.target)}</span>
        </div>
        <div class="goal-progress-track">
          <div class="goal-progress-bar ${complete ? 'complete' : ''}" style="width: ${pct}%"></div>
        </div>
        <div class="goal-footer">
          <span class="goal-pct ${complete ? 'complete' : ''}">${complete ? '🎉 Concluída!' : escHtml(pct.toFixed(1) + '%')}</span>
          <span class="goal-remaining">${complete ? '' : `Faltam ${fmt(remaining)}`}</span>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================
// RENDER: PLAN
// ==========================================

function renderPlan() {
  document.getElementById('monthLabelPlan').textContent = monthName(currentMonthPlan, currentYearPlan);
  const txs = filterByMonth(state.transactions, currentMonthPlan, currentYearPlan);
  const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  document.getElementById('planIncome').textContent = fmt(income);
  document.getElementById('planExpense').textContent = fmt(expense);
  const planBalEl = document.getElementById('planBalance');
  planBalEl.textContent = fmt(balance);
  planBalEl.style.color = balance < 0 ? 'var(--red)' : balance > 0 ? 'var(--green)' : 'var(--text)';

  // Sort by date descending
  const sorted = [...txs].sort((a, b) => new Date(b.date) - new Date(a.date));
  renderTransactionItems(document.getElementById('planList'), sorted);
}

// ==========================================
// RENDER: CATEGORY CHART (Donut)
// ==========================================

function renderCategoryChart(txs) {
  const expenses = txs.filter(t => t.type === 'expense');
  const catMap = {};
  expenses.forEach(tx => {
    catMap[tx.category] = (catMap[tx.category] || 0) + tx.amount;
  });

  const labels = Object.keys(catMap).map(k => CATEGORY_LABELS[k] || k);
  const data = Object.values(catMap);
  const emptyEl = document.getElementById('categoryEmpty');

  if (!data.length) {
    emptyEl.classList.remove('hidden');
    if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
    return;
  }
  emptyEl.classList.add('hidden');

  const ctx = document.getElementById('categoryChart').getContext('2d');
  if (categoryChart) categoryChart.destroy();

  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: CHART_COLORS.slice(0, data.length),
        borderWidth: 0,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1a1f2e',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleColor: '#f0f2f7',
          bodyColor: '#8892a4',
          callbacks: {
            label: ctx => ` ${fmt(ctx.parsed)}`
          }
        }
      },
      animation: { animateRotate: true, duration: 800 }
    }
  });
}

// ==========================================
// RENDER: BALANCE CHART (Line)
// ==========================================

function renderBalanceChart() {
  // Build last 6 months data
  const months = [];
  const balances = [];

  for (let i = 5; i >= 0; i--) {
    let m = currentMonth - i;
    let y = currentYear;
    while (m < 0) { m += 12; y--; }
    const txs = filterByMonth(state.transactions, m, y);
    const inc = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const names = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    months.push(names[m]);
    balances.push(parseFloat((inc - exp).toFixed(2)));
  }

  const emptyEl = document.getElementById('balanceEmpty');
  const hasData = balances.some(v => v !== 0);

  if (!hasData) {
    emptyEl.classList.remove('hidden');
    if (balanceChart) { balanceChart.destroy(); balanceChart = null; }
    return;
  }
  emptyEl.classList.add('hidden');

  const ctx = document.getElementById('balanceChart').getContext('2d');
  if (balanceChart) balanceChart.destroy();

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 130);
  gradient.addColorStop(0, 'rgba(59,130,246,0.35)');
  gradient.addColorStop(1, 'rgba(59,130,246,0)');

  balanceChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [{
        data: balances,
        borderColor: '#3b82f6',
        backgroundColor: gradient,
        borderWidth: 2,
        pointBackgroundColor: '#3b82f6',
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.4,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1a1f2e',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleColor: '#f0f2f7',
          bodyColor: '#8892a4',
          callbacks: {
            label: ctx => ` ${fmt(ctx.parsed.y)}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#4a5568', font: { size: 9, family: 'DM Sans' } },
          border: { display: false }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: {
            color: '#4a5568',
            font: { size: 9, family: 'DM Sans' },
            callback: v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v,
            maxTicksLimit: 4,
          },
          border: { display: false }
        }
      },
      animation: { duration: 800 }
    }
  });
}

// ==========================================
// FILTER CHIPS
// ==========================================

document.querySelectorAll('.filter-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    renderTransactionList();
  });
});

// ==========================================
// RENDER ALL
// ==========================================

function renderAll() {
  renderDashboard();
  renderTransactionList();
  renderGoals();
  renderPlan();
}

// ==========================================
// EVENT DELEGATION
// ==========================================

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if (action === 'edit-tx') openEditTransaction(id);
  else if (action === 'delete-tx') deleteTransaction(id);
  else if (action === 'add-to-goal') openAddToGoal(id);
  else if (action === 'delete-goal') deleteGoal(id);
});

// ==========================================
// INIT
// ==========================================

// Set initial month labels
document.getElementById('monthLabel').textContent = monthName(currentMonth, currentYear);
document.getElementById('monthLabelPlan').textContent = monthName(currentMonthPlan, currentYearPlan);
