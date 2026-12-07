'use strict';

const STORAGE_KEY = 'daybook.v1';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const icon = name => `<i data-lucide="${name}"></i>`;
const uid = () => globalThis.crypto?.randomUUID?.() || `expense-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const pad = value => String(value).padStart(2, '0');
const localDay = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const localDateTime = date => `${localDay(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const startOfWeek = date => { const result = startOfDay(date); result.setDate(result.getDate() - (result.getDay() + 6) % 7); return result; };
const sum = expenses => expenses.reduce((total, expense) => total + Math.round(expense.amount * 100), 0) / 100;
const palette = ['#64815b', '#a8bb87', '#e3b57f', '#91adb2', '#bca1ae', '#c4ce9d', '#86a98f', '#d2ad98', '#a4a8c3', '#b6bca9'];
const defaultCategories = [
  ['food', 'Food & Dining', 'utensils', '#edf2e4', '#719052'],
  ['groceries', 'Groceries', 'shopping-basket', '#eef1df', '#8d9f58'],
  ['transport', 'Transportation', 'bus-front', '#eaf1f3', '#71929c'],
  ['shopping', 'Shopping', 'shopping-bag', '#f7ede8', '#bd947d'],
  ['bills', 'Bills & Utilities', 'zap', '#f8f2df', '#b59b4f'],
  ['entertainment', 'Entertainment', 'clapperboard', '#f0ebf4', '#a08ab1'],
  ['health', 'Health', 'heart-pulse', '#f8eaea', '#bd8686'],
  ['travel', 'Travel', 'plane', '#eaf2ef', '#78a08d'],
  ['personal', 'Personal', 'user-round', '#f3ecef', '#ac899c'],
  ['other', 'Other', 'ellipsis', '#eff1eb', '#8c9880']
].map(([id, name, symbol, background, color]) => ({ id, name, symbol, background, color }));
const defaultPayments = ['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Other'];
const newState = () => ({ version: 1, currency: 'INR', demo: true, categories: structuredClone(defaultCategories), expenses: [], preferences: { category: 'food', payment: 'UPI' }, monthlyBudget: 0, bills: [], lastBackupAt: null, reminderAfter: null });

function demoExpenses() {
  const descriptions = {
    food: ['Morning coffee', 'Lunch at The Green Bowl', 'Dinner with friends', 'A little coffee break', 'Weekend brunch'],
    groceries: ['Weekly grocery run', 'Fresh fruits & vegetables', 'Milk, bread & eggs'],
    transport: ['Uber to the office', 'Metro recharge', 'Auto ride home'],
    shopping: ['A new everyday tote', 'Home essentials'],
    bills: ['Phone recharge', 'Internet bill'],
    entertainment: ['Movie night', 'Music subscription'],
    health: ['Pharmacy essentials'],
    personal: ['Haircut'],
    travel: ['Weekend train tickets']
  };
  const categories = ['food', 'transport', 'groceries', 'food', 'shopping', 'food', 'bills', 'entertainment', 'food', 'groceries', 'transport', 'health', 'personal', 'travel'];
  const amounts = { food: [180, 320, 650, 140, 450], groceries: [1240, 480, 210], transport: [185, 300, 90], shopping: [890, 1450], bills: [299, 799], entertainment: [420, 119], health: [350], personal: [400], travel: [720] };
  const result = [];
  const today = new Date();
  for (let offset = 0; offset < 87; offset++) {
    const count = offset === 0 ? 5 : offset % 5 === 0 ? 3 : offset % 3 === 0 ? 1 : 2;
    for (let index = 0; index < count; index++) {
      const category = categories[(offset * 3 + index) % categories.length];
      const choices = descriptions[category];
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset, 9 + index * 2, (offset * 7 + index * 13) % 60);
      result.push({ id: uid(), date: localDateTime(date), amount: amounts[category][(offset + index) % amounts[category].length], description: choices[(offset + index) % choices.length], category, payment: ['UPI', 'UPI', 'Cash', 'Credit Card', 'Debit Card'][index % 5] });
    }
  }
  return result;
}

function validateState(candidate) {
  if (!candidate || candidate.version !== 1 || !Array.isArray(candidate.categories) || !Array.isArray(candidate.expenses) || !['INR', 'USD', 'GBP', 'EUR', 'CAD', 'AUD'].includes(candidate.currency)) throw new Error('Unsupported backup format.');
  if (!candidate.categories.length || candidate.categories.length > 200 || candidate.expenses.length > 100000) throw new Error('Invalid backup size.');
  const categoryIds = new Set();
  const categoryNames = new Set();
  for (const category of candidate.categories) {
    if (typeof category.id !== 'string' || typeof category.name !== 'string' || !category.name.trim() || category.name.length > 40 || categoryIds.has(category.id) || categoryNames.has(category.name.toLowerCase())) throw new Error('Invalid or duplicate category.');
    categoryIds.add(category.id);
    categoryNames.add(category.name.toLowerCase());
  }
  const expenseIds = new Set();
  for (const expense of candidate.expenses) {
    if (typeof expense.id !== 'string' || expenseIds.has(expense.id) || !Number.isFinite(expense.amount) || expense.amount <= 0 || expense.amount > 999999999 || typeof expense.date !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(expense.date) || Number.isNaN(new Date(expense.date).getTime()) || typeof expense.description !== 'string' || !expense.description.trim() || expense.description.length > 160 || !categoryIds.has(expense.category) || !defaultPayments.includes(expense.payment)) throw new Error('Invalid expense in backup.');
    expenseIds.add(expense.id);
  }
  candidate.categories = candidate.categories.map((category, index) => {
    const original = defaultCategories.find(item => item.id === category.id);
    return { id: category.id, name: category.name.trim(), symbol: original?.symbol || 'tag', background: original?.background || '#edf2e4', color: original?.color || palette[index % palette.length] };
  });
  candidate.demo = candidate.demo === true;
  candidate.preferences = { category: categoryIds.has(candidate.preferences?.category) ? candidate.preferences.category : candidate.categories[0].id, payment: defaultPayments.includes(candidate.preferences?.payment) ? candidate.preferences.payment : 'UPI' };
  candidate.monthlyBudget ??= 0;
  candidate.bills ??= [];
  if (!Number.isFinite(candidate.monthlyBudget) || candidate.monthlyBudget < 0 || candidate.monthlyBudget > 999999999 || !Array.isArray(candidate.bills) || candidate.bills.length > 200) throw new Error('Invalid budget or recurring bills.');
  const billIds = new Set();
  for (const bill of candidate.bills) {
    if (typeof bill.id !== 'string' || billIds.has(bill.id) || typeof bill.name !== 'string' || !bill.name.trim() || bill.name.length > 80 || !Number.isFinite(bill.amount) || bill.amount <= 0 || bill.amount > 999999999 || !categoryIds.has(bill.category) || !defaultPayments.includes(bill.payment) || !['weekly', 'monthly', 'yearly'].includes(bill.frequency) || !validBillDate(bill.nextDate) || !Number.isInteger(bill.anchorDay) || bill.anchorDay < 1 || bill.anchorDay > 31 || !Number.isInteger(bill.anchorMonth) || bill.anchorMonth < 0 || bill.anchorMonth > 11) throw new Error('Invalid recurring bill.');
    billIds.add(bill.id);
  }
  for (const key of ['lastBackupAt', 'reminderAfter']) {
    candidate[key] ??= null;
    if (candidate[key] !== null && (typeof candidate[key] !== 'string' || !Number.isFinite(Date.parse(candidate[key])))) throw new Error('Invalid backup reminder date.');
  }
  return candidate;
}
function validBillDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(`${value}T12:00`).getTime()) && localDay(new Date(`${value}T12:00`)) === value;
}

let state = newState();
let storageWarning = '';
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) state = validateState(JSON.parse(saved));
  else state.expenses = demoExpenses();
} catch (error) {
  state.demo = false;
  storageWarning = 'Saved data could not be loaded. Restore a backup before adding expenses. Existing browser data has not been overwritten.';
}
let view = 'monthly';
let selectedDate = startOfDay(new Date());
let sort = { field: 'date', direction: 'desc' };
let trendMode = 'daily';
let editingId = null;
let ledgerPage = 1;
const PAGE_SIZE = 7;
let toastTimer;
let dateTouched = false;
let confirmationAction = null;
let entryId = null;
let entryTrigger = null;
let entryDraft = null;
let billEditingId = null;
const entryHome = $('#quick-add').parentElement;

function icons() { globalThis.lucide?.createIcons(); }
function money(amount, compact = false) {
  return new Intl.NumberFormat(state.currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: state.currency, minimumFractionDigits: compact ? 0 : 2, maximumFractionDigits: compact ? 0 : 2 }).format(amount);
}
function categoryById(id) { return state.categories.find(category => category.id === id) || state.categories[0]; }
function notify(message, undo = null) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  if (undo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-undo';
    button.textContent = 'Undo';
    button.addEventListener('click', undo, { once: true });
    $('#toast').append(button);
  }
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, undo ? 8000 : 4500);
}
function persist() {
  if (storageWarning) {
    $('#save-status').innerHTML = `${icon('triangle-alert')} Not saved`;
    notify('Storage needs attention. Export a backup before closing this page.');
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('#save-status').innerHTML = '<span></span> All changes saved';
    return true;
  } catch (error) {
    $('#save-status').innerHTML = `${icon('triangle-alert')} Not saved`;
    notify('Browser storage is unavailable or full. Export a backup to keep your changes.');
    return false;
  }
}
function periodBounds(period = view, date = selectedDate) {
  let start = startOfDay(date);
  let end = new Date(start);
  if (period === 'daily') end.setDate(end.getDate() + 1);
  else if (period === 'weekly') { start = startOfWeek(date); end = new Date(start); end.setDate(end.getDate() + 7); }
  else if (period === 'monthly') { start = new Date(date.getFullYear(), date.getMonth(), 1); end = new Date(date.getFullYear(), date.getMonth() + 1, 1); }
  else return null;
  return { start, end };
}
function inPeriod(expenses, period, date) {
  const bounds = periodBounds(period, date);
  return bounds ? expenses.filter(expense => { const time = new Date(expense.date); return time >= bounds.start && time < bounds.end; }) : [...expenses];
}
function periodText() {
  if (view === 'all') return 'All transactions';
  if (view === 'daily') return selectedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  if (view === 'monthly') return selectedDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const { start, end } = periodBounds();
  end.setDate(end.getDate() - 1);
  return `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
function getVisibleExpenses() {
  const search = $('#search').value.toLowerCase().trim();
  const category = $('#filter-category').value;
  const payment = $('#filter-payment').value;
  const min = $('#filter-min').value === '' ? -Infinity : Number($('#filter-min').value);
  const max = $('#filter-max').value === '' ? Infinity : Number($('#filter-max').value);
  return inPeriod(state.expenses, view, selectedDate).filter(expense => (!category || expense.category === category) && (!payment || expense.payment === payment) && expense.amount >= min && expense.amount <= max && (!search || `${expense.description} ${categoryById(expense.category).name} ${expense.payment} ${expense.amount} ${expense.date}`.toLowerCase().includes(search))).sort((first, second) => {
    let comparison;
    if (sort.field === 'amount') comparison = first.amount - second.amount;
    else if (sort.field === 'category') comparison = categoryById(first.category).name.localeCompare(categoryById(second.category).name);
    else comparison = first.date.localeCompare(second.date);
    return (sort.direction === 'desc' ? -comparison : comparison) || second.date.localeCompare(first.date);
  });
}
function renderSummary() {
  const now = new Date();
  const today = inPeriod(state.expenses, 'daily', now);
  const week = inPeriod(state.expenses, 'weekly', now);
  const month = inPeriod(state.expenses, 'monthly', now);
  const metrics = [
    { title: "Today's spending", value: money(sum(today)), symbol: 'sun', note: `${today.length} ${today.length === 1 ? 'transaction' : 'transactions'} today`, noteSymbol: 'arrow-up-right' },
    { title: 'This week', value: money(sum(week)), symbol: 'calendar-days', note: 'Monday to Sunday', noteSymbol: 'calendar-range' },
    { title: 'This month', value: money(sum(month)), symbol: 'calendar', note: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), noteSymbol: 'calendar-check' },
    { title: 'Transactions', value: month.length, symbol: 'receipt-text', note: 'This month · every spend counts', noteSymbol: 'check-check' }
  ];
  $('#summary').innerHTML = metrics.map(metric => `<article class="summary-card"><div class="metric-top"><span>${metric.title}</span>${icon(metric.symbol)}</div><div class="metric-value" style="--metric-characters:${String(metric.value).length}">${metric.value}</div><div class="metric-note">${icon(metric.noteSymbol)}${metric.note}</div></article>`).join('');
}
function renderOptions() {
  const frequencies = {};
  const payments = {};
  for (const expense of state.expenses) { frequencies[expense.category] = (frequencies[expense.category] || 0) + 1; payments[expense.payment] = (payments[expense.payment] || 0) + 1; }
  const categories = [...state.categories].sort((first, second) => (frequencies[second.id] || 0) - (frequencies[first.id] || 0));
  $('#category-options').innerHTML = categories.map(category => `<option value="${escapeHTML(category.name)}"></option>`).join('');
  $('#payment-options').innerHTML = [...defaultPayments].sort((first, second) => (payments[second] || 0) - (payments[first] || 0)).map(payment => `<option value="${payment}"></option>`).join('');
  const currentCategory = $('#filter-category').value;
  $('#filter-category').innerHTML = '<option value="">All categories</option>' + state.categories.map(category => `<option value="${escapeHTML(category.id)}">${escapeHTML(category.name)}</option>`).join('');
  $('#filter-category').value = currentCategory;
  const currentPayment = $('#filter-payment').value;
  $('#filter-payment').innerHTML = '<option value="">All methods</option>' + defaultPayments.map(payment => `<option>${payment}</option>`).join('');
  $('#filter-payment').value = currentPayment;
}
function renderLedger(resetPage = true) {
  const expenses = getVisibleExpenses();
  if (resetPage) ledgerPage = 1;
  const pageCount = Math.max(1, Math.ceil(expenses.length / PAGE_SIZE));
  ledgerPage = Math.min(ledgerPage, pageCount);
  const pageStart = (ledgerPage - 1) * PAGE_SIZE;
  $('#previous-page').disabled = ledgerPage <= 1;
  $('#next-page').disabled = ledgerPage >= pageCount;
  $('#ledger-count').textContent = expenses.length;
  $('#period-label').textContent = periodText();
  $('#period-picker').value = localDay(selectedDate);
  $('#period-picker').disabled = view === 'all';
  $('#previous-period').disabled = view === 'all';
  $('#next-period').disabled = view === 'all';
  $('#go-today').disabled = view === 'all';
  $('#table-record-count').textContent = expenses.length ? `${pageStart + 1}–${Math.min(pageStart + PAGE_SIZE, expenses.length)} of ${expenses.length}` : '0 expenses';
  $('#table-total').textContent = money(sum(expenses));
  const hasFilters = ['filter-category', 'filter-payment', 'filter-min', 'filter-max'].some(id => $(`#${id}`).value !== '');
  $('.filter-dot').hidden = !hasFilters;
  $('#empty-state').hidden = expenses.length !== 0;
  $('#empty-description').textContent = state.expenses.length ? 'Try another period or adjust your search and filters.' : 'Add your first expense to get started.';
  let previousDay = '';
  $('#expense-rows').innerHTML = expenses.slice(pageStart, pageStart + PAGE_SIZE).map((expense, pageIndex) => {
    const index = pageStart + pageIndex;
    const category = categoryById(expense.category);
    const date = new Date(expense.date);
    const day = localDay(date);
    let group = '';
    if (sort.field === 'date' && day !== previousDay) {
      const dailyTotal = sum(expenses.filter(item => item.date.slice(0, 10) === day));
      group = `<tr class="group-row"><td colspan="7"><span>${escapeHTML(date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}</span><strong>${money(dailyTotal)}</strong></td></tr>`;
      previousDay = day;
    }
    const safeId = escapeHTML(expense.id);
    if (editingId === expense.id) return `${group}<tr class="editing-row" data-id="${safeId}"><td class="row-number">${index + 1}</td><td><input data-edit="date" type="datetime-local" value="${escapeHTML(expense.date)}" aria-label="Edit date and time"></td><td><input data-edit="description" value="${escapeHTML(expense.description)}" maxlength="160" aria-label="Edit description"></td><td><input data-edit="category" value="${escapeHTML(category.name)}" list="category-options" aria-label="Edit category"></td><td><input data-edit="payment" value="${escapeHTML(expense.payment)}" list="payment-options" aria-label="Edit payment method"></td><td><input data-edit="amount" type="number" min="0.01" max="999999999" step="0.01" value="${expense.amount.toFixed(2)}" aria-label="Edit amount" required></td><td><div class="row-actions"><button class="icon-button" data-action="save" aria-label="Save changes">${icon('check')}</button><button class="icon-button" data-action="cancel" aria-label="Cancel editing">${icon('x')}</button></div></td></tr>`;
    return `${group}<tr data-id="${safeId}"><td class="row-number">${pad(index + 1)}</td><td><span class="date-main">${escapeHTML(date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }))}</span><span class="date-time">${escapeHTML(date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }))}</span></td><td><span class="description-text">${escapeHTML(expense.description)}</span></td><td><span class="category-badge" style="background:${category.background};color:${category.color}">${icon(category.symbol)}${escapeHTML(category.name)}</span></td><td><span class="payment-text">${icon(expense.payment === 'Cash' ? 'banknote' : expense.payment === 'UPI' ? 'smartphone' : 'credit-card')}${escapeHTML(expense.payment)}</span></td><td class="expense-amount">${money(expense.amount)}</td><td><div class="row-actions"><button class="icon-button" data-action="edit" aria-label="Edit ${escapeHTML(expense.description)}" title="Edit expense">${icon('pencil')}</button><button class="icon-button delete-button" data-action="delete" aria-label="Delete ${escapeHTML(expense.description)}" title="Delete expense">${icon('trash-2')}</button></div></td></tr>`;
  }).join('');
  for (const header of $$('th:has([data-sort])')) { const button = $('[data-sort]', header); header.setAttribute('aria-sort', sort.field === button.dataset.sort ? sort.direction === 'desc' ? 'descending' : 'ascending' : 'none'); }
  icons();
}
function renderAnalytics() {
  $('#insights-view').value = view;
  $('#insights-date').value = localDay(selectedDate);
  for (const id of ['insights-date', 'insights-previous', 'insights-next']) $(`#${id}`).disabled = view === 'all';
  const expenses = inPeriod(state.expenses, view, selectedDate);
  const total = sum(expenses);
  const totals = new Map();
  for (const expense of expenses) totals.set(expense.category, (totals.get(expense.category) || 0) + Math.round(expense.amount * 100));
  const breakdown = [...totals].sort((first, second) => second[1] - first[1]);
  let offset = 0;
  const segments = breakdown.map(([id, cents], index) => {
    const start = offset;
    offset += cents / (total * 100) * 100;
    return `${palette[index % palette.length]} ${start}% ${offset}%`;
  });
  $('#breakdown-period').textContent = view === 'all' ? 'All time, by category' : `${periodText()}, by category`;
  $('#category-chart').innerHTML = `<div class="donut-wrap"><div class="donut" role="img" aria-label="Category spending breakdown" style="background:${segments.length ? `conic-gradient(${segments.join(',')})` : '#edf1e7'}"></div><div class="donut-label"><span>Total spent</span><strong>${money(total, true)}</strong><span>${breakdown.length} ${breakdown.length === 1 ? 'category' : 'categories'}</span></div></div><div class="breakdown-list">${breakdown.length ? breakdown.map(([id, cents], index) => `<div class="breakdown-row"><span class="color-dot" style="background:${palette[index % palette.length]}"></span><span class="category-name">${escapeHTML(categoryById(id).name)}</span><strong>${money(cents / 100, true)}</strong><span class="percent">${Math.round(cents / total)}%</span></div>`).join('') : '<p class="settings-note">Your spending breakdown will appear here.</p>'}</div>`;
  const byDay = new Map();
  for (const expense of expenses) { const day = expense.date.slice(0, 10); byDay.set(day, (byDay.get(day) || 0) + Math.round(expense.amount * 100)); }
  let elapsedDays;
  if (view === 'all') {
    const dates = state.expenses.map(expense => new Date(expense.date).getTime());
    const first = dates.length ? startOfDay(new Date(Math.min(...dates))) : startOfDay(new Date());
    const last = dates.length ? startOfDay(new Date(Math.max(Date.now(), ...dates))) : first;
    elapsedDays = calendarDays(first, last);
  } else {
    const bounds = periodBounds();
    const last = new Date(bounds.end); last.setDate(last.getDate() - 1);
    const today = startOfDay(new Date());
    elapsedDays = calendarDays(bounds.start, today >= bounds.start && today < bounds.end ? today : last);
  }
  const highest = [...byDay].sort((first, second) => second[1] - first[1])[0];
  $('#insight-stats').innerHTML = `<div class="insight-stat"><span>Daily average</span><strong>${money(total / elapsedDays, true)}</strong></div><div class="insight-stat"><span>Highest spending day</span><strong>${highest ? new Date(`${highest[0]}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'}</strong>${highest ? `<small>${money(highest[1] / 100, true)}</small>` : ''}</div><div class="insight-stat"><span>Transactions in view</span><strong>${expenses.length}</strong><small>${byDay.size} active ${byDay.size === 1 ? 'day' : 'days'}</small></div>`;
  renderTrend();
  icons();
}
function calendarDays(start, end) { return Math.max(1, Math.round((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86400000) + 1); }
function renderTrend() {
  const buckets = [];
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  if (trendMode === 'monthly') {
    for (let index = 0; index < 12; index++) { const date = new Date(year, index, 1); buckets.push({ key: `${year}-${pad(index + 1)}`, label: date.toLocaleDateString('en-GB', { month: 'short' }), full: date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), amount: 0 }); }
  } else {
    const bounds = view === 'daily' || view === 'weekly' ? periodBounds('weekly', selectedDate) : periodBounds('monthly', selectedDate);
    for (const date = new Date(bounds.start); date < bounds.end; date.setDate(date.getDate() + 1)) buckets.push({ key: localDay(date), label: date.getDate(), full: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), amount: 0 });
  }
  const bucketMap = new Map(buckets.map(bucket => [bucket.key, bucket]));
  for (const expense of state.expenses) { const bucket = bucketMap.get(expense.date.slice(0, trendMode === 'monthly' ? 7 : 10)); if (bucket) bucket.amount += Math.round(expense.amount * 100); }
  buckets.forEach(bucket => { bucket.amount /= 100; });
  const total = buckets.reduce((amount, bucket) => amount + Math.round(bucket.amount * 100), 0) / 100;
  $('#trend-total').textContent = money(total);
  const caption = trendMode === 'monthly' ? `${year} total spending` : view === 'daily' || view === 'weekly' ? 'across the selected week' : selectedDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  $('#trend-caption').textContent = caption;
  $('#trend-subtitle').textContent = trendMode === 'monthly' ? 'The bigger picture, month by month.' : 'A little perspective, day by day.';
  const max = Math.max(...buckets.map(bucket => bucket.amount), 1);
  const ceiling = Math.ceil(max / (max > 1000 ? 1000 : max > 100 ? 100 : 10)) * (max > 1000 ? 1000 : max > 100 ? 100 : 10);
  const width = 650; const left = 43; const right = 12; const top = 7; const height = 124; const slot = (width - left - right) / buckets.length;
  const axes = [0, .5, 1].map(fraction => { const value = ceiling * fraction; const label = value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : Math.round(value); const position = top + height - fraction * height; return `<line class="chart-grid" x1="${left}" x2="${width - right}" y1="${position}" y2="${position}"/><text class="chart-label" x="${left - 10}" y="${position + 3}" text-anchor="end">${label}</text>`; }).join('');
  const currentKey = trendMode === 'monthly' ? localDay(new Date()).slice(0, 7) : localDay(new Date());
  const labelStep = buckets.length > 20 ? 5 : buckets.length > 10 ? 2 : 1;
  const bars = buckets.map((bucket, index) => {
    const barHeight = bucket.amount / ceiling * height;
    return `<rect class="chart-bar${bucket.key === currentKey ? ' current' : ''}" x="${left + index * slot + slot * .24}" y="${top + height - barHeight}" width="${slot * .52}" height="${barHeight}" rx="2"><title>${escapeHTML(bucket.full)}: ${escapeHTML(money(bucket.amount))}</title></rect>${index % labelStep === 0 || index === buckets.length - 1 ? `<text class="chart-label" x="${left + index * slot + slot / 2}" y="152" text-anchor="middle">${bucket.label}</text>` : ''}`;
  }).join('');
  $('#trend-chart').innerHTML = `<svg viewBox="0 0 650 165" preserveAspectRatio="none" role="img" aria-label="${escapeHTML(caption)}: ${escapeHTML(money(total))}">${axes}${bars}</svg>`;
}
function repeatCandidates() {
  if (state.demo) return [];
  const groups = new Map();
  for (const expense of state.expenses) {
    const description = expense.description.trim().toLowerCase();
    if (!description || description === 'expense') continue;
    const key = JSON.stringify([description, Math.round(expense.amount * 100), expense.category]);
    const existing = groups.get(key);
    if (existing) {
      existing.count++;
      if (expense.date > existing.expense.date) existing.expense = expense;
    } else groups.set(key, { expense, count: 1 });
  }
  return [...groups.values()].sort((first, second) => second.count - first.count || second.expense.date.localeCompare(first.expense.date)).slice(0, 4).map(group => group.expense);
}
function renderRepeats() {
  const candidates = repeatCandidates();
  $('#repeat-section').hidden = candidates.length === 0;
  $('#repeat-shortcuts').innerHTML = candidates.map(expense => {
    const category = categoryById(expense.category);
    const label = `Add ${expense.description}, ${money(expense.amount)}, ${category.name}, UPI`;
    return `<button type="button" class="repeat-shortcut" data-repeat-id="${escapeHTML(expense.id)}" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}">${icon('plus')}<span class="repeat-name">${escapeHTML(expense.description)}</span><strong>${money(expense.amount)}</strong></button>`;
  }).join('');
}
function nextBillDate(bill) {
  const current = new Date(`${bill.nextDate}T12:00`);
  if (bill.frequency === 'weekly') { current.setDate(current.getDate() + 7); return localDay(current); }
  const year = current.getFullYear() + (bill.frequency === 'yearly' ? 1 : 0);
  const month = bill.frequency === 'yearly' ? bill.anchorMonth : current.getMonth() + 1;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return localDay(new Date(year, month, Math.min(bill.anchorDay, lastDay), 12));
}
function billMarkup(bill, editable = false) {
  const today = localDay(new Date());
  const due = new Date(`${bill.nextDate}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const status = bill.nextDate < today ? 'Overdue' : bill.nextDate === today ? 'Due today' : 'Due';
  return `<div class="bill-row" data-bill-id="${escapeHTML(bill.id)}"><div class="bill-details"><strong>${escapeHTML(bill.name)}</strong><span class="${bill.nextDate <= today ? 'due-alert' : ''}">${status} ${escapeHTML(due)} · ${bill.frequency}</span></div><strong class="bill-amount">${money(bill.amount)}</strong><div class="bill-actions"><button class="button secondary" data-bill-action="pay"><i data-lucide="check"></i> Mark paid</button>${editable ? `<button class="icon-button" data-bill-action="edit" aria-label="Edit ${escapeHTML(bill.name)}" title="Edit bill">${icon('pencil')}</button><button class="icon-button" data-bill-action="delete" aria-label="Delete ${escapeHTML(bill.name)}" title="Delete bill">${icon('trash-2')}</button>` : ''}</div></div>`;
}
function renderPlanning() {
  const spent = state.demo ? 0 : sum(inPeriod(state.expenses, 'monthly', new Date()));
  const remaining = state.monthlyBudget - spent;
  $('#budget-overview').innerHTML = state.monthlyBudget ? `<div><span>${remaining < 0 ? 'Over budget' : 'Left this month'}</span><strong class="${remaining < 0 ? 'due-alert' : ''}">${money(Math.abs(remaining))}</strong><button class="icon-button" id="edit-budget" aria-label="Edit monthly budget" title="Edit monthly budget">${icon('sliders-horizontal')}</button></div><progress max="${state.monthlyBudget}" value="${Math.min(spent, state.monthlyBudget)}" aria-label="Monthly spending against budget"></progress><small>${money(spent)} of ${money(state.monthlyBudget)}</small>` : `<button class="text-button" id="edit-budget">${icon('gauge')} Set monthly budget</button>`;
  $('#edit-budget').addEventListener('click', () => { $('#settings-dialog').showModal(); $('#monthly-budget').focus(); });
  $('#monthly-budget').value = state.monthlyBudget || '';
  const bills = [...state.bills].sort((first, second) => first.nextDate.localeCompare(second.nextDate));
  $('#upcoming-bills').innerHTML = bills.length ? bills.slice(0, 3).map(bill => billMarkup(bill)).join('') : '<p class="settings-note">No upcoming bills.</p><button class="button secondary" id="first-bill"><i data-lucide="plus"></i> Add bill</button>';
  $('#first-bill')?.addEventListener('click', openBills);
  if ($('#bills-dialog').open) renderBills();
  const last = state.lastBackupAt ? Date.parse(state.lastBackupAt) : 0;
  const reminderAfter = state.reminderAfter ? Date.parse(state.reminderAfter) : 0;
  $('#backup-reminder').hidden = state.demo || !state.expenses.length || Date.now() < reminderAfter || Date.now() - last < 7 * 86400000;
  $('#backup-status').textContent = state.lastBackupAt ? `Last backup requested: ${new Date(state.lastBackupAt).toLocaleDateString('en-GB')}. Check that the file finished downloading.` : 'No backup requested yet.';
}
function renderBills() {
  $('#bills-list').innerHTML = [...state.bills].sort((first, second) => first.nextDate.localeCompare(second.nextDate)).map(bill => billMarkup(bill, true)).join('');
  const category = $('#bill-category').value;
  $('#bill-category').innerHTML = state.categories.map(item => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');
  $('#bill-category').value = state.categories.some(item => item.id === category) ? category : state.categories[0].id;
  const payment = $('#bill-payment').value;
  $('#bill-payment').innerHTML = defaultPayments.map(item => `<option>${item}</option>`).join('');
  $('#bill-payment').value = payment || 'UPI';
  icons();
}
function resetBillForm() {
  billEditingId = null;
  $('#bill-form').reset();
  $('#bill-form [name="nextDate"]').value = localDay(new Date());
  $('#bill-form-title').textContent = 'New bill';
  $('#cancel-bill-edit').hidden = true;
  $('#bill-error').hidden = true;
}
function openBills() {
  renderBills(); resetBillForm(); $('#bills-dialog').showModal();
}
function backupData() {
  const timestamp = new Date().toISOString();
  download(JSON.stringify({ ...state, lastBackupAt: timestamp, reminderAfter: null }, null, 2), `daybook-backup-${localDay(new Date())}.json`, 'application/json');
  state.lastBackupAt = timestamp;
  state.reminderAfter = null;
  persist(); renderPlanning(); icons();
}
$('#budget-form').addEventListener('submit', event => {
  event.preventDefault();
  const amount = Math.round(Number($('#monthly-budget').value) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 0 || amount > 999999999) return;
  state.monthlyBudget = amount;
  const saved = persist(); renderPlanning(); icons();
  if (saved) notify(amount ? 'Monthly budget saved.' : 'Budget turned off.');
});
$('#settings-categories').addEventListener('click', () => { renderCategories(); $('#category-dialog').showModal(); });
for (const id of ['settings-bills', 'manage-bills']) $(`#${id}`).addEventListener('click', openBills);
$('#reminder-backup').addEventListener('click', backupData);
$('#reminder-dismiss').addEventListener('click', () => { state.reminderAfter = new Date(Date.now() + 7 * 86400000).toISOString(); persist(); renderPlanning(); icons(); });
$('#cancel-bill-edit').addEventListener('click', resetBillForm);
$('#bill-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const previous = state.bills.find(bill => bill.id === billEditingId);
    const date = new Date(`${values.nextDate}T12:00`);
    const unchangedDate = previous?.nextDate === values.nextDate && previous?.frequency === values.frequency;
    const bill = { ...values, id: billEditingId || uid(), name: values.name.trim(), amount: Math.round(Number(values.amount) * 100) / 100, anchorDay: unchangedDate ? previous.anchorDay : date.getDate(), anchorMonth: unchangedDate ? previous.anchorMonth : date.getMonth() };
    const candidate = structuredClone(state);
    candidate.bills = candidate.bills.filter(item => item.id !== bill.id).concat(bill);
    validateState(candidate);
    state.bills = candidate.bills;
    const saved = persist(); resetBillForm(); render();
    if (saved) notify(previous ? 'Bill updated.' : 'Recurring bill added.');
  } catch (error) { $('#bill-error').textContent = error.message; $('#bill-error').hidden = false; }
});
function handleBillAction(event) {
  const button = event.target.closest('[data-bill-action]');
  if (!button) return;
  const bill = state.bills.find(item => item.id === button.closest('[data-bill-id]').dataset.billId);
  if (!bill) return;
  if (button.dataset.billAction === 'edit') {
    billEditingId = bill.id;
    for (const [name, value] of Object.entries(bill)) { const field = $(`[name="${name}"]`, $('#bill-form')); if (field) field.value = value; }
    $('#bill-form-title').textContent = 'Edit bill'; $('#cancel-bill-edit').hidden = false; $('#bill-error').hidden = true;
    $('#bill-form [name="name"]').focus();
  } else if (button.dataset.billAction === 'delete') {
    confirmAction('Delete recurring bill?', `Remove ${bill.name} from upcoming bills? Previously recorded expenses are kept.`, () => { state.bills = state.bills.filter(item => item.id !== bill.id); const saved = persist(); resetBillForm(); render(); if (saved) notify('Recurring bill deleted.'); });
  } else {
    const dueDate = bill.nextDate;
    confirmAction('Record bill payment?', `${bill.name}: ${money(bill.amount)}. Record an expense today and advance the due date to ${nextBillDate(bill)}?`, () => {
      if (!state.bills.includes(bill) || bill.nextDate !== dueDate) return;
      bill.nextDate = nextBillDate(bill);
      const { saved, record } = addExpense({ amount: bill.amount, description: bill.name, category: bill.category, payment: bill.payment, date: localDateTime(new Date()) }, false);
      $('#bills-dialog').close();
      $('#settings-dialog').close();
      if (saved) notify('Payment recorded.', () => {
        state.expenses = state.expenses.filter(item => item.id !== record.id);
        const current = state.bills.find(item => item.id === bill.id);
        if (current && current.nextDate === nextBillDate({ ...bill, nextDate: dueDate })) current.nextDate = dueDate;
        const undone = persist(); render(); if (undone) notify('Payment undone.');
      });
    }, 'Mark paid');
  }
}
$('#upcoming-bills').addEventListener('click', handleBillAction);
$('#bills-list').addEventListener('click', handleBillAction);
function render() {
  $('#demo-banner').hidden = !state.demo;
  renderSummary(); renderOptions(); renderLedger(); renderAnalytics(); renderRepeats(); renderPlanning();
  $('#currency-symbol').textContent = new Intl.NumberFormat('en', { style: 'currency', currency: state.currency }).formatToParts(0).find(part => part.type === 'currency').value;
  $('#currency-select').value = state.currency;
  icons();
}
function resetForm() {
  $('#expense-form').reset();
  $('#category').value = categoryById(state.preferences.category).name;
  $('#payment').value = 'UPI';
  $('#expense-date').value = localDateTime(new Date());
  $('#form-error').hidden = true;
  dateTouched = false;
}
function openQuickAdd(expense = null) {
  if (expense instanceof Event) expense = null;
  entryTrigger = document.activeElement;
  entryId = expense?.id || null;
  if (expense) {
    entryDraft = { values: Object.fromEntries(new FormData($('#expense-form'))), dateTouched };
    for (const [name, value] of Object.entries(expense)) {
      const input = $(`[name="${name}"]`, $('#expense-form'));
      if (input) input.value = name === 'category' ? categoryById(value).name : value;
    }
    dateTouched = true;
  }
  $('#quick-add-title').textContent = expense ? 'Edit expense' : 'Add expense';
  $('.save-expense').innerHTML = `${icon(expense ? 'check' : 'plus')} ${expense ? 'Save changes' : 'Add expense'}`;
  $('#form-error').hidden = true;
  $('#quick-add').classList.add('open');
  if (expense || matchMedia('(max-width:1060px)').matches) {
    $('#entry-dialog').append($('#quick-add'));
    $('#entry-dialog').showModal();
    document.body.classList.add('entry-open');
    syncEntryViewport();
  }
  if (!dateTouched) $('#expense-date').value = localDateTime(new Date());
  if (!$('#entry-dialog').open) $('#quick-add').scrollIntoView({ block: 'nearest' });
  icons();
  $('#amount').focus();
}
function finishEntry() {
  const editedRowId = entryId;
  $('#quick-add').classList.remove('open');
  entryHome.prepend($('#quick-add'));
  document.body.classList.remove('entry-open');
  if (entryDraft) {
    for (const [name, value] of Object.entries(entryDraft.values)) $(`[name="${name}"]`, $('#expense-form')).value = value;
    dateTouched = entryDraft.dateTouched;
  }
  entryDraft = null;
  entryId = null;
  $('#quick-add-title').textContent = 'Add expense';
  $('.save-expense').innerHTML = `${icon('plus')} Add expense`;
  icons();
  const replacement = editedRowId ? $$('[data-id]', $('#expense-rows')).find(row => row.dataset.id === editedRowId)?.querySelector('[data-action="edit"]') : null;
  const returnTarget = entryTrigger?.isConnected ? entryTrigger : replacement || (matchMedia('(max-width:1060px)').matches ? $('#mobile-add') : $('#amount'));
  returnTarget.focus({ preventScroll: true });
}
function syncEntryViewport() {
  if (!$('#entry-dialog').open) return;
  const viewport = window.visualViewport;
  const height = viewport?.height || window.innerHeight;
  const bottom = Math.max(0, window.innerHeight - height - (viewport?.offsetTop || 0));
  $('#entry-dialog').style.setProperty('--entry-height', `${Math.floor(height)}px`);
  $('#entry-dialog').style.setProperty('--entry-bottom', `${Math.floor(bottom)}px`);
}
window.visualViewport?.addEventListener('resize', syncEntryViewport);
window.visualViewport?.addEventListener('scroll', syncEntryViewport);
function closeQuickAdd() {
  if ($('#entry-dialog').open) $('#entry-dialog').close();
  else finishEntry();
}
$('#entry-dialog').addEventListener('close', finishEntry);
$('#entry-dialog').addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeQuickAdd(); }
});
// A datalist only shows options matching the current text, so clear the field on focus to reveal every option.
function restoreListInput(input) {
  if (input.dataset.previous === undefined) return;
  if (!input.value.trim()) input.value = input.dataset.previous;
  input.placeholder = input.dataset.placeholder || '';
  delete input.dataset.previous;
  delete input.dataset.placeholder;
}
document.addEventListener('focusin', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.list || input.dataset.previous !== undefined) return;
  input.dataset.previous = input.value;
  input.dataset.placeholder = input.placeholder;
  if (input.value) input.placeholder = input.value;
  input.value = '';
});
document.addEventListener('focusout', event => {
  if (event.target instanceof HTMLInputElement && event.target.list) restoreListInput(event.target);
});
document.addEventListener('click', event => {
  const wrapper = event.target.closest?.('.input-with-icon');
  const input = wrapper && $('input[list]', wrapper);
  if (!input || event.target === input) return;
  input.focus();
  try { input.showPicker?.(); } catch {}
});
// Exact match first, then prefix, then word prefix, then substring.
function bestMatch(names, text) {
  const query = text.trim().toLowerCase();
  if (!query) return undefined;
  const lower = names.map(name => name.toLowerCase());
  const index = [
    name => name === query,
    name => name.startsWith(query),
    name => name.split(/[^a-z0-9]+/).some(word => word.startsWith(query)),
    name => name.includes(query)
  ].reduce((found, test) => found >= 0 ? found : lower.findIndex(test), -1);
  return index >= 0 ? names[index] : undefined;
}
document.addEventListener('keydown', event => {
  const input = event.target;
  if (event.key !== 'Enter' || !(input instanceof HTMLInputElement) || !input.list || !input.value.trim()) return;
  const names = [...input.list.options].map(option => option.value);
  if (names.some(name => name.toLowerCase() === input.value.trim().toLowerCase())) return;
  const match = bestMatch(names, input.value);
  if (!match) return;
  event.preventDefault();
  event.stopPropagation();
  input.value = match;
}, true);
function formValues(root, inline = false) {
  for (const input of $$('input[list]', root)) restoreListInput(input);
  const field = name => inline ? $(`[data-edit="${name}"]`, root) : $(`[name="${name}"]`, root);
  for (const input of $$('input', root)) if (!input.reportValidity()) return null;
  const categoryName = field('category').value.trim();
  const matchedCategory = bestMatch(state.categories.map(item => item.name), categoryName);
  const category = categoryName ? state.categories.find(item => item.name === matchedCategory) : state.categories.find(item => item.id === 'other') || state.categories[0];
  if (!category) throw new Error('Choose an existing category, or create one in Categories.');
  const paymentName = field('payment').value.trim() || 'UPI';
  const payment = bestMatch(defaultPayments, paymentName);
  if (!payment) throw new Error('Choose a payment method from the list.');
  const amount = Math.round(Number(field('amount').value) * 100) / 100;
  const description = field('description').value.trim() || 'Expense';
  const date = field('date').value || localDateTime(new Date());
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 || Number.isNaN(new Date(date).getTime())) throw new Error('Enter a valid amount and date.');
  return { amount, description, date, category: category.id, payment };
}
function confirmAction(title, message, action, label = 'Delete') {
  $('#confirm-title').textContent = title;
  $('#confirm-message').textContent = message;
  $('#confirm-ok').textContent = label;
  confirmationAction = action;
  $('#confirm-dialog').showModal();
}
function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function csvCell(value) {
  let text = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function addExpense(expense, resetEntry = true) {
  if (state.demo) { state.expenses = []; state.demo = false; }
  const record = { ...expense, id: uid() };
  state.expenses.push(record);
  state.preferences = { category: expense.category, payment: 'UPI' };
  selectedDate = startOfDay(new Date(expense.date));
  for (const id of ['search', 'filter-category', 'filter-payment', 'filter-min', 'filter-max']) $(`#${id}`).value = '';
  sort = { field: 'date', direction: 'desc' };
  $('#sort-mobile').value = 'date-desc';
  editingId = null;
  const saved = persist();
  if (resetEntry) { resetForm(); closeQuickAdd(); }
  render();
  return { saved, record };
}
$('#repeat-shortcuts').addEventListener('click', event => {
  const button = event.target.closest('[data-repeat-id]');
  if (!button || state.demo) return;
  const source = state.expenses.find(expense => expense.id === button.dataset.repeatId);
  if (!source) return;
  const { saved, record } = addExpense({ amount: source.amount, description: source.description, category: source.category, payment: 'UPI', date: localDateTime(new Date()) }, false);
  if (saved) notify(`Added ${record.description} · ${money(record.amount)}`, () => {
    state.expenses = state.expenses.filter(expense => expense.id !== record.id);
    const undone = persist();
    render();
    if (undone) notify('Repeat expense undone.');
  });
});
$('#expense-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    if (!dateTouched) $('#expense-date').value = localDateTime(new Date());
    const expense = formValues(event.currentTarget);
    if (!expense) return;
    if (entryId) {
      const existing = state.expenses.find(item => item.id === entryId);
      if (!existing) throw new Error('This expense no longer exists.');
      Object.assign(existing, expense);
      const saved = persist();
      closeQuickAdd(); render();
      if (saved) notify('Changes saved.');
      return;
    }
    const { saved } = addExpense(expense);
    if (saved) notify('Expense added. A little more accounted for.');
    if (!matchMedia('(max-width:760px)').matches) $('#amount').focus();
  } catch (error) { $('#form-error').textContent = error.message; $('#form-error').hidden = false; }
});
$('#expense-date').addEventListener('input', () => { dateTouched = true; });
$('#amount').addEventListener('focus', () => { if (!dateTouched) $('#expense-date').value = localDateTime(new Date()); });
for (const id of ['add-row', 'mobile-add', 'empty-add']) $(`#${id}`).addEventListener('click', openQuickAdd);
$('#close-quick-add').addEventListener('click', closeQuickAdd);
$('#mobile-overlay').addEventListener('click', closeQuickAdd);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#entry-dialog').open && !document.querySelector('dialog[open]')) closeQuickAdd(); });
$$('[data-view]').forEach(button => button.addEventListener('click', () => {
  view = button.dataset.view;
  editingId = null;
  $$('[data-view]').forEach(tab => { tab.classList.toggle('active', tab === button); tab.setAttribute('aria-selected', String(tab === button)); });
  renderLedger(); renderAnalytics();
}));
function navigatePeriod(direction) {
  if (view === 'monthly') selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + direction, 1);
  else selectedDate.setDate(selectedDate.getDate() + direction * (view === 'weekly' ? 7 : 1));
  editingId = null; renderLedger(); renderAnalytics();
}
$('#previous-period').addEventListener('click', () => navigatePeriod(-1));
$('#next-period').addEventListener('click', () => navigatePeriod(1));
$('#previous-page').addEventListener('click', () => { if (ledgerPage > 1) { ledgerPage--; editingId = null; renderLedger(false); } });
$('#next-page').addEventListener('click', () => { ledgerPage++; editingId = null; renderLedger(false); });
$('#go-today').addEventListener('click', () => { selectedDate = startOfDay(new Date()); editingId = null; renderLedger(); renderAnalytics(); });
$('#period-picker').addEventListener('change', event => { if (!event.target.value) return; selectedDate = new Date(`${event.target.value}T12:00`); editingId = null; renderLedger(); renderAnalytics(); });
$('#filter-toggle').addEventListener('click', () => { $('#filters').hidden = !$('#filters').hidden; $('#filter-toggle').setAttribute('aria-expanded', String(!$('#filters').hidden)); });
for (const id of ['search', 'filter-category', 'filter-payment', 'filter-min', 'filter-max']) $(`#${id}`).addEventListener('input', () => { editingId = null; renderLedger(); });
$('#clear-filters').addEventListener('click', () => { for (const id of ['search', 'filter-category', 'filter-payment', 'filter-min', 'filter-max']) $(`#${id}`).value = ''; renderLedger(); });
$$('[data-sort]').forEach(button => button.addEventListener('click', () => { const field = button.dataset.sort; sort = { field, direction: sort.field === field && sort.direction === 'desc' ? 'asc' : 'desc' }; $('#sort-mobile').value = `${sort.field}-${sort.direction}`; renderLedger(); }));
$('#sort-mobile').addEventListener('change', event => { const [field, direction] = event.target.value.split('-'); sort = { field, direction }; renderLedger(); });
$('#expense-rows').addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const row = button.closest('[data-id]');
  const expense = state.expenses.find(item => item.id === row.dataset.id);
  if (!expense) return;
  if (button.dataset.action === 'edit') openQuickAdd(expense);
  if (button.dataset.action === 'cancel') { editingId = null; renderLedger(false); }
  if (button.dataset.action === 'delete') confirmAction('Delete this expense?', `${expense.description} · ${money(expense.amount)}. This cannot be undone.`, () => { state.expenses = state.expenses.filter(item => item.id !== expense.id); const saved = persist(); render(); if (saved) notify('Expense deleted.'); });
  if (button.dataset.action === 'save') {
    try { const values = formValues(row, true); if (!values) return; Object.assign(expense, values); editingId = null; const saved = persist(); render(); if (saved) notify('Changes saved.'); }
    catch (error) { notify(error.message); }
  }
});
$('#expense-rows').addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('[data-edit]')) { event.preventDefault(); $('[data-action="save"]', event.target.closest('tr')).click(); } if (event.key === 'Escape' && editingId) { editingId = null; renderLedger(); } });
$('#export-button').addEventListener('click', () => {
  const expenses = getVisibleExpenses();
  const rows = [['Date & Time', 'Amount', 'Currency', 'Description', 'Category', 'Payment Method'], ...expenses.map(expense => [expense.date.replace('T', ' '), expense.amount.toFixed(2), state.currency, expense.description, categoryById(expense.category).name, expense.payment])];
  download('\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n'), `daybook-${view}-${localDay(selectedDate)}.csv`, 'text/csv;charset=utf-8');
  notify(`Exported ${expenses.length} expenses from the current view.`);
});
for (const mode of ['daily', 'monthly']) $(`#trend-${mode}`).addEventListener('click', () => { trendMode = mode; for (const item of ['daily', 'monthly']) { $(`#trend-${item}`).classList.toggle('active', item === mode); $(`#trend-${item}`).setAttribute('aria-pressed', String(item === mode)); } renderTrend(); });
$$('[data-page]').forEach(button => button.addEventListener('click', () => {
  const insights = button.dataset.page === 'insights';
  $('main').classList.toggle('insights-page', insights);
  $$('[data-page]').forEach(item => { const active = item.dataset.page === button.dataset.page; item.classList.toggle('active', active); if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current'); });
  $('#page-title').textContent = insights ? 'Spending insights' : 'Expenses';
  $('#insights-period').hidden = !insights;
  $('#page-subtitle').textContent = insights ? 'Find the patterns behind the everyday.' : 'Little spends. A clearer picture.';
  $('#breadcrumb-page').textContent = insights ? 'Spending insights' : 'Expense tracker';
}));
function renderCategories() {
  $('#category-list').innerHTML = state.categories.map(category => `<div class="manage-category" data-category-id="${escapeHTML(category.id)}"><span class="color-dot" style="background:${category.color}"></span><input value="${escapeHTML(category.name)}" maxlength="40" aria-label="Rename ${escapeHTML(category.name)}"><button class="icon-button" data-category-action="save" aria-label="Save category name" title="Save category name">${icon('check')}</button><button class="icon-button" data-category-action="delete" aria-label="Delete ${escapeHTML(category.name)}" title="Delete category">${icon('trash-2')}</button></div>`).join('');
  $('#category-error').hidden = true; icons();
}
for (const id of ['manage-categories', 'breakdown-manage']) $(`#${id}`).addEventListener('click', () => { renderCategories(); $('#category-dialog').showModal(); });
$('#category-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('#new-category').value.trim();
  if (!name || state.categories.some(category => category.name.toLowerCase() === name.toLowerCase())) { $('#category-error').textContent = 'Choose a unique category name.'; $('#category-error').hidden = false; return; }
  if (state.categories.length >= 200) { notify('You can have up to 200 categories.'); return; }
  state.categories.push({ id: uid(), name, symbol: 'tag', background: '#edf2e4', color: '#719052' });
  const saved = persist(); $('#new-category').value = ''; renderCategories(); render(); if (saved) notify('Category added.');
});
$('#category-list').addEventListener('click', event => {
  const button = event.target.closest('[data-category-action]'); if (!button) return;
  const row = button.closest('[data-category-id]');
  const category = state.categories.find(item => item.id === row.dataset.categoryId);
  if (button.dataset.categoryAction === 'save') {
    const name = $('input', row).value.trim();
    if (!name || state.categories.some(item => item.id !== category.id && item.name.toLowerCase() === name.toLowerCase())) { $('#category-error').textContent = 'Category names must be nonempty and unique.'; $('#category-error').hidden = false; return; }
    const previousName = category.name;
    category.name = name;
    if ($('#category').value === previousName) $('#category').value = name;
    const saved = persist(); renderCategories(); render(); if (saved) notify('Category updated everywhere.');
  } else {
    if (state.categories.length <= 1) { notify('Keep at least one category.'); return; }
    const used = state.expenses.filter(expense => expense.category === category.id).length;
    const replacement = state.categories.find(item => item.id === 'other' && item.id !== category.id) || state.categories.find(item => item.id !== category.id);
    confirmAction('Delete category?', used ? `${used} expenses will be moved to ${replacement.name}. No expenses will be deleted.` : `Remove ${category.name}?`, () => {
      for (const expense of state.expenses) if (expense.category === category.id) expense.category = replacement.id;
      for (const bill of state.bills) if (bill.category === category.id) bill.category = replacement.id;
      state.categories = state.categories.filter(item => item.id !== category.id);
      if (state.preferences.category === category.id) state.preferences.category = replacement.id;
      if ($('#category').value === category.name) $('#category').value = replacement.name;
      const saved = persist(); renderCategories(); render(); if (saved) notify('Category removed.');
    });
  }
});
for (const id of ['settings-button', 'top-settings', 'mobile-settings']) $(`#${id}`).addEventListener('click', () => $('#settings-dialog').showModal());
$('#insights-view').addEventListener('change', event => $(`[data-view="${event.target.value}"]`).click());
$('#insights-date').addEventListener('change', event => { if (!event.target.value) return; selectedDate = startOfDay(new Date(`${event.target.value}T12:00`)); renderLedger(); renderAnalytics(); });
$('#insights-previous').addEventListener('click', () => navigatePeriod(-1));
$('#insights-next').addEventListener('click', () => navigatePeriod(1));
$$('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$$('dialog').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } }));
$('#confirm-cancel').addEventListener('click', () => { confirmationAction = null; $('#confirm-dialog').close(); });
$('#confirm-ok').addEventListener('click', () => { const action = confirmationAction; confirmationAction = null; $('#confirm-dialog').close(); action?.(); });
$('#currency-select').addEventListener('change', event => { state.currency = event.target.value; persist(); render(); });
$('#backup-button').addEventListener('click', backupData);
$('#restore-button').addEventListener('click', () => $('#restore-file').click());
$('#restore-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error('Backup is too large (maximum 30 MB).');
    const restored = validateState(JSON.parse(await file.text()));
    confirmAction('Restore this backup?', `Replace current data with ${restored.expenses.length} expenses and ${restored.categories.length} categories? Download a backup first to keep your current records.`, () => { state = restored; storageWarning = ''; editingId = null; const saved = persist(); resetForm(); render(); $('#settings-dialog').close(); if (saved) notify('Backup restored.'); }, 'Restore');
  } catch (error) { notify(`Could not restore: ${error.message}`); }
  event.target.value = '';
});
function startFresh() {
  state.expenses = []; state.demo = false; storageWarning = ''; editingId = null; selectedDate = startOfDay(new Date());
  const saved = persist(); resetForm(); render(); if (saved) notify('A fresh start. Your daybook is ready.');
}
$('#start-fresh').addEventListener('click', () => { startFresh(); openQuickAdd(); });
$('#clear-data').addEventListener('click', () => confirmAction('Delete all expenses?', 'This removes all expense records from this browser. Download a backup first. Categories and preferences will be kept.', () => { startFresh(); $('#settings-dialog').close(); }, 'Delete all'));
$('#load-demo').addEventListener('click', () => confirmAction('Load sample expenses?', 'This replaces your current expenses. Back up your records first. Sample data is clearly labeled and is removed when you add a real expense.', () => { state.expenses = demoExpenses(); state.demo = true; storageWarning = ''; editingId = null; const known = new Set(state.categories.map(category => category.id)); for (const category of defaultCategories) if (!known.has(category.id)) { const duplicate = state.categories.find(item => item.name.toLowerCase() === category.name.toLowerCase()); state.categories.push({ ...category, name: duplicate ? `${category.name} (sample)` : category.name }); } const saved = persist(); resetForm(); render(); $('#settings-dialog').close(); if (saved) notify('Sample daybook loaded.'); }, 'Load samples'));
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try { const updated = validateState(JSON.parse(event.newValue)); if (editingId || $('#amount').value || $('#description').value) { notify('Data changed in another tab. Back up this tab before saving to avoid overwriting changes.'); return; } state = updated; render(); resetForm(); notify('Updated from your other tab.'); } catch (error) { notify('Another tab changed data in an unsupported format.'); }
});
$('#today-label').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
let installPrompt = null;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); installPrompt = event; $('#install-app').hidden = false;
});
$('#install-app').addEventListener('click', async () => {
  if (!installPrompt) return;
  const prompt = installPrompt; installPrompt = null; $('#install-app').hidden = true;
  await prompt.prompt(); await prompt.userChoice;
});
window.addEventListener('appinstalled', () => { installPrompt = null; $('#install-app').hidden = true; notify('Daybook installed.'); });
if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol) && window.isSecureContext) {
  $('#offline-status').textContent = 'Preparing offline access...';
  navigator.serviceWorker.register('./sw.js').then(registration => {
    navigator.serviceWorker.ready.then(() => { $('#offline-status').textContent = 'Ready offline. Install from your browser menu or use Add to Home Screen on iPhone.'; });
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) notify('Update available. Close all Daybook tabs and reopen to update.');
        if (worker.state === 'redundant' && !navigator.serviceWorker.controller) $('#offline-status').textContent = 'Offline setup failed. Reconnect and reload to try again.';
      });
    });
  }).catch(() => { $('#offline-status').textContent = 'Offline setup unavailable. Reconnect and reload to try again.'; });
} else {
  $('#offline-status').textContent = 'Local files work offline. Home-screen installation requires HTTPS hosting, such as GitHub Pages.';
}
render(); resetForm();
if (storageWarning) { $('#save-status').innerHTML = `${icon('triangle-alert')} Storage needs attention`; icons(); notify(storageWarning); }