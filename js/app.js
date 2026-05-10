class Utils {
  static generateAccountNumber() {
    const prefix = 'NB';
    const num = String(Math.floor(100000000 + Math.random() * 900000000));
    return `${prefix}${num}`;
  }

  static formatCurrency(amount) {
    return '₹' + Math.abs(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  static formatDate(date) {
    return date.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  static validateAmount(amount) {
    if (isNaN(amount) || amount <= 0)
      throw new Error('Amount must be a positive number.');
    if (amount > 10000000)
      throw new Error('Amount exceeds single-transaction limit of ₹1 Cr.');
    return true;
  }

  static sortByBalance(accounts, desc = true) {
    return [...accounts].sort((a, b) => desc ? b.balance - a.balance : a.balance - b.balance);
  }

  static sortTransactionsByAmount(txns, desc = true) {
    return [...txns].sort((a, b) =>
      desc
        ? Math.abs(b.amount) - Math.abs(a.amount)
        : Math.abs(a.amount) - Math.abs(b.amount)
    );
  }

  static sortTransactionsByDate(txns, desc = true) {
    return [...txns].sort((a, b) => desc ? b.date - a.date : a.date - b.date);
  }
}

//TRANSACTION
class Transaction {
  constructor(type, amount, balanceBefore, description = '') {
    this.id           = 'TX' + Date.now() + Math.floor(Math.random() * 1000);
    this.type         = type;   // 'deposit' | 'withdraw' | 'interest' | 'undo'
    this.amount       = amount;
    this.balanceBefore= balanceBefore;
    this.balanceAfter = balanceBefore + amount;
    this.description  = description;
    this.date         = new Date();
  }
}

//STACK — LIFO (used for undo)
class TransactionStack {
  #items = [];

  push(tx)    { this.#items.push(tx); }
  pop()       { return this.#items.pop(); }
  peek()      { return this.#items[this.#items.length - 1]; }
  isEmpty()   { return this.#items.length === 0; }
  size()      { return this.#items.length; }
  toArray()   { return [...this.#items]; }
}

//QUEUE — FIFO (used for service requests)
class ServiceQueue {
  #items = [];

  enqueue(item) { this.#items.push(item); }
  dequeue()     { return this.#items.length ? this.#items.shift() : null; }
  peek()        { return this.#items[0]; }
  isEmpty()     { return this.#items.length === 0; }
  size()        { return this.#items.length; }
  toArray()     { return [...this.#items]; }
  clear()       { this.#items = []; }
}

//BASE BANK ACCOUNT
class BankAccount {
  // Private fields — true encapsulation (ES2022)
  #balance;
  #accountNumber;
  #transactionHistory;
  #undoStack;

  constructor(holderName, initialDeposit, phone = '') {
    if (!holderName || holderName.trim().length < 2)
      throw new Error('Holder name must be at least 2 characters.');
    if (initialDeposit < 0)
      throw new Error('Initial deposit cannot be negative.');

    this.holderName       = holderName.trim();
    this.phone            = phone;
    this.#accountNumber   = Utils.generateAccountNumber();
    this.#balance         = 0;
    this.#transactionHistory = [];
    this.#undoStack       = new TransactionStack();
    this.createdAt        = new Date();

    if (initialDeposit > 0) this._recordDeposit(initialDeposit, 'Opening deposit');
  }

  //Public getters (read-only access to private fields)
  get accountNumber() { return this.#accountNumber; }
  get balance()       { return this.#balance; }
  get transactions()  { return this.#transactionHistory; }

  // Protected helpers — used by subclasses
  _recordDeposit(amount, desc = 'Deposit') {
    const tx = new Transaction('deposit', amount, this.#balance, desc);
    this.#balance += amount;
    tx.balanceAfter = this.#balance;
    this.#transactionHistory.push(tx);
    this.#undoStack.push(tx);
    return tx;
  }

  _recordWithdrawal(amount, desc = 'Withdrawal') {
    const tx = new Transaction('withdraw', -amount, this.#balance, desc);
    this.#balance -= amount;
    tx.balanceAfter = this.#balance;
    this.#transactionHistory.push(tx);
    this.#undoStack.push(tx);
    return tx;
  }

  // Public banking operations
  deposit(amount) {
    Utils.validateAmount(amount);
    return this._recordDeposit(amount);
  }

  withdraw(amount) {
    Utils.validateAmount(amount);
    if (amount > this.#balance)
      throw new Error(`Insufficient funds. Available: ${Utils.formatCurrency(this.#balance)}`);
    return this._recordWithdrawal(amount);
  }

  // Undo — pops from LIFO stack and reverses last transaction
  undoLastTransaction() {
    if (this.#undoStack.isEmpty()) throw new Error('No transactions to undo.');
    const last = this.#undoStack.pop();
    this.#balance -= last.amount; // reverses deposit (+) or withdrawal (-)
    const undoTx = new Transaction(
      'undo',
      -last.amount,
      last.balanceAfter,
      `UNDO: ${last.description || last.type}`
    );
    undoTx.balanceAfter = this.#balance;
    this.#transactionHistory.push(undoTx);
    return undoTx;
  }

  // Returns sorted transaction history
  getStatement(sortBy = 'date', desc = true) {
    if (sortBy === 'amount')
      return Utils.sortTransactionsByAmount(this.#transactionHistory, desc);
    return Utils.sortTransactionsByDate(this.#transactionHistory, desc);
  }

  // Polymorphic methods — overridden by subclasses
  getAccountType() { return 'Bank Account'; }

  getAccountInfo() {
    return {
      accountNumber : this.#accountNumber,
      holder        : this.holderName,
      type          : this.getAccountType(),
      balance       : this.#balance,
      txnCount      : this.#transactionHistory.length
    };
  }
}

//SAVINGS ACCOUNT (extends BankAccount)
class SavingsAccount extends BankAccount {
  #interestRate;
  #interestEarned;

  constructor(holderName, initialDeposit, interestRate = 4.5, phone = '') {
    super(holderName, initialDeposit, phone);
    if (interestRate < 0 || interestRate > 20)
      throw new Error('Interest rate must be between 0% and 20%.');
    this.#interestRate   = interestRate;
    this.#interestEarned = 0;
  }

  get interestRate()   { return this.#interestRate; }
  get interestEarned() { return this.#interestEarned; }

  // Override — polymorphism
  getAccountType() { return 'Savings'; }

  // Calculate and apply interest for N months
  applyInterest(months = 1) {
    const interest = +(this.balance * (this.#interestRate / 100) * (months / 12)).toFixed(2);
    if (interest <= 0) throw new Error('Balance too low to generate interest.');
    this.#interestEarned += interest;
    this._recordDeposit(interest, `Interest at ${this.#interestRate}% p.a. (${months}mo)`);
    return interest;
  }

  getAccountInfo() {
    return {
      ...super.getAccountInfo(),
      interestRate  : this.#interestRate,
      interestEarned: this.#interestEarned
    };
  }
}

//CURRENT ACCOUNT (extends BankAccount)
class CurrentAccount extends BankAccount {
  #overdraftLimit;
  #overdraftUsed;

  constructor(holderName, initialDeposit, overdraftLimit = 50000, phone = '') {
    super(holderName, initialDeposit, phone);
    if (overdraftLimit < 0) throw new Error('Overdraft limit cannot be negative.');
    this.#overdraftLimit = overdraftLimit;
    this.#overdraftUsed  = 0;
  }

  get overdraftLimit() { return this.#overdraftLimit; }
  get overdraftUsed()  { return this.#overdraftUsed; }

  // Override — polymorphism (adds overdraft handling)
  getAccountType() { return 'Current'; }

  withdraw(amount) {
    Utils.validateAmount(amount);
    const available = this.balance + this.#overdraftLimit;
    if (amount > available)
      throw new Error(`Exceeds balance + overdraft. Max available: ${Utils.formatCurrency(available)}`);

    if (amount > this.balance) {
      this.#overdraftUsed += (amount - this.balance);
    }
    return this._recordWithdrawal(
      amount,
      amount > this.balance ? 'Overdraft Withdrawal' : 'Withdrawal'
    );
  }

  getAccountInfo() {
    return {
      ...super.getAccountInfo(),
      overdraftLimit: this.#overdraftLimit,
      overdraftUsed : this.#overdraftUsed
    };
  }
}

//BANK — SINGLETON
class Bank {
  static #instance = null;
  #accounts      = [];   // Array — primary storage for all accounts
  #serviceQueue  = new ServiceQueue();
  #processedQueue= [];

  static getInstance() {
    if (!Bank.#instance) Bank.#instance = new Bank();
    return Bank.#instance;
  }

  // Account management
  addAccount(account) { this.#accounts.push(account); }

  getAccount(accountNumber) {
    return this.#accounts.find(a => a.accountNumber === accountNumber) || null;
  }

  getAllAccounts()  { return [...this.#accounts]; }

  // Sorting — top N customers by balance (descending)
  getTopCustomers(n = 5) {
    return Utils.sortByBalance(this.#accounts).slice(0, n);
  }

  getTotalBalance() {
    return this.#accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  }

  getTotalTransactions() {
    return this.#accounts.reduce((sum, a) => sum + a.transactions.length, 0);
  }

  // Service queue operations
  enqueueRequest(req) { this.#serviceQueue.enqueue(req); }

  processNext() {
    const req = this.#serviceQueue.dequeue();
    if (req) { req.processedAt = new Date(); this.#processedQueue.push(req); }
    return req;
  }

  getQueue()     { return this.#serviceQueue.toArray(); }
  clearQueue()   { this.#serviceQueue.clear(); }
  getProcessed() { return [...this.#processedQueue]; }

  // Generate system-wide financial report
  generateReport() {
    const accounts    = this.#accounts;
    const savings     = accounts.filter(a => a instanceof SavingsAccount);
    const current     = accounts.filter(a => a instanceof CurrentAccount);
    const totalBal    = this.getTotalBalance();
    const totalTxns   = this.getTotalTransactions();
    const allTxns     = accounts.flatMap(a => a.transactions);
    const deposits    = allTxns.filter(t => t.type === 'deposit')
                               .reduce((s, t) => s + t.amount, 0);
    const withdrawals = allTxns.filter(t => t.type === 'withdraw')
                               .reduce((s, t) => s + Math.abs(t.amount), 0);
    const interest    = allTxns.filter(t => t.type === 'interest')
                               .reduce((s, t) => s + t.amount, 0);
    return { accounts, savings, current, totalBal, totalTxns, deposits, withdrawals, interest };
  }
}

//  GLOBAL STATE
const bank = Bank.getInstance();
let selectedAccountNum = null;

//  UI FUNCTIONS

/** Switch visible page and run its render function */
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('nav-' + name)?.classList.add('active');
  if (name === 'dashboard') renderDashboard();
  if (name === 'reports')   renderReports();
  if (name === 'queue')     renderQueue();
  if (name === 'account' && selectedAccountNum) renderAccountDetail(selectedAccountNum);
}

/** Show a brief notification toast */
function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'show ' + type;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 3200);
}

// Toggle savings/current specific fields in the create form
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('new-type').addEventListener('change', e => {
    document.getElementById('savings-fields').style.display =
      e.target.value === 'savings' ? '' : 'none';
    document.getElementById('current-fields').style.display =
      e.target.value === 'current' ? '' : 'none';
  });
});

/** Create a new account from the form values */
function createAccount() {
  try {
    const name  = document.getElementById('new-name').value.trim();
    const type  = document.getElementById('new-type').value;
    const bal   = parseFloat(document.getElementById('new-balance').value) || 0;
    const phone = document.getElementById('new-phone').value.trim();

    let account;
    if (type === 'savings') {
      const rate = parseFloat(document.getElementById('new-interest').value) || 4.5;
      account = new SavingsAccount(name, bal, rate, phone);
    } else {
      const od = parseFloat(document.getElementById('new-overdraft').value) || 50000;
      account = new CurrentAccount(name, bal, od, phone);
    }

    bank.addAccount(account);
    toast(`Account ${account.accountNumber} created for ${name}`, 'success');
    clearForm();
    renderSidebar();
    renderDashboard();
    openAccount(account.accountNumber);
  } catch (e) {
    toast(e.message, 'error');
  }
}

/** Reset the create-account form */
function clearForm() {
  ['new-name', 'new-balance', 'new-phone'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('new-interest').value = '4.5';
  document.getElementById('new-overdraft').value = '50000';
}

/** Open and display an account's detail page */
function openAccount(num) {
  selectedAccountNum = num;
  document.querySelectorAll('.acct-item').forEach(el => el.classList.remove('selected'));
  const el = document.querySelector(`[data-acct="${num}"]`);
  if (el) el.classList.add('selected');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-account').classList.add('active');
  renderAccountDetail(num);
}


//SIDEBAR
function renderSidebar() {
  const container = document.getElementById('sidebar-accounts');
  const accounts  = bank.getAllAccounts();

  if (!accounts.length) {
    container.innerHTML = `<div class="empty-state" style="padding:1rem">
      <p style="font-size:0.7rem;">No accounts yet</p>
    </div>`;
    return;
  }

  container.innerHTML = accounts.map(a => `
    <div class="acct-item${a.accountNumber === selectedAccountNum ? ' selected' : ''}"
         data-acct="${a.accountNumber}"
         onclick="openAccount('${a.accountNumber}')">
      <div class="acct-name">
        ${a.holderName}
        <span class="acct-type-badge badge-${a.getAccountType().toLowerCase()}">${a.getAccountType()}</span>
      </div>
      <div class="acct-num">${a.accountNumber}</div>
      <div class="acct-bal">${Utils.formatCurrency(a.balance)}</div>
    </div>
  `).join('');
}

//DASHBOARD
function renderDashboard() {
  document.getElementById('stat-total').textContent    = bank.getAllAccounts().length;
  document.getElementById('stat-deposits').textContent = Utils.formatCurrency(bank.getTotalBalance());
  document.getElementById('stat-txns').textContent     = bank.getTotalTransactions();

  // Top customers (sorted by balance)
  const topEl = document.getElementById('top-customers');
  const top   = bank.getTopCustomers(5);

  if (!top.length) {
    topEl.innerHTML = `<div class="empty-state">
      <div class="empty-icon">🏦</div><p>Create accounts to see rankings</p>
    </div>`;
  } else {
    topEl.innerHTML = top.map((a, i) => `
      <div class="rank-row">
        <div class="rank-pos${i < 3 ? ' top' : ''}">#${i + 1}</div>
        <div class="rank-info">
          <div class="rank-name">${a.holderName}</div>
          <div class="rank-type">${a.accountNumber} · ${a.getAccountType()}</div>
        </div>
        <div class="rank-bal">${Utils.formatCurrency(a.balance)}</div>
      </div>
    `).join('');
  }

  // All accounts table
  const tableEl = document.getElementById('all-accounts-table');
  const accounts = bank.getAllAccounts();

  if (!accounts.length) {
    tableEl.innerHTML = `<div class="empty-state">
      <div class="empty-icon">📋</div><p>No accounts created yet</p>
    </div>`;
    return;
  }

  tableEl.innerHTML = `
    <table>
      <thead><tr>
        <th>Account No.</th>
        <th>Holder</th>
        <th>Type</th>
        <th>Balance</th>
        <th>Transactions</th>
        <th>Created</th>
      </tr></thead>
      <tbody>
        ${accounts.map(a => `
          <tr style="cursor:pointer" onclick="openAccount('${a.accountNumber}')">
            <td><code>${a.accountNumber}</code></td>
            <td>${a.holderName}</td>
            <td><span class="tag tag-${a.getAccountType() === 'Savings' ? 'green' : 'blue'}">${a.getAccountType()}</span></td>
            <td style="font-weight:600">${Utils.formatCurrency(a.balance)}</td>
            <td>${a.transactions.length}</td>
            <td>${Utils.formatDate(a.createdAt)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

//ACCOUNT DETAIL
function renderAccountDetail(num) {
  const a = bank.getAccount(num);
  if (!a) return;

  const isSavings = a instanceof SavingsAccount;
  const isCurrent = a instanceof CurrentAccount;
  const balNeg    = a.balance < 0;
  const txns      = a.getStatement('date', true);

  document.getElementById('account-detail-content').innerHTML = `
    <div class="detail-header">
      <div>
        <div class="detail-name">${a.holderName}</div>
        <div class="detail-meta">
          <span class="tag tag-${isSavings ? 'green' : 'blue'}">${a.getAccountType()}</span>
          &nbsp;<code>${a.accountNumber}</code>
          ${a.phone ? ' · ' + a.phone : ''}
        </div>
        <div class="detail-meta" style="margin-top:0.4rem;">
          Opened ${Utils.formatDate(a.createdAt)}
        </div>
      </div>
      <div class="balance-display">
        <div class="balance-label">Current Balance</div>
        <div class="balance-amount${balNeg ? ' negative' : ''}">
          ₹${a.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </div>
        ${isSavings ? `<div style="font-size:0.7rem;color:var(--mid);margin-top:0.3rem;">Interest rate: ${a.interestRate}% p.a.</div>` : ''}
        ${isCurrent ? `<div style="font-size:0.7rem;color:var(--mid);margin-top:0.3rem;">Overdraft limit: ${Utils.formatCurrency(a.overdraftLimit)}</div>` : ''}
      </div>
    </div>

    <div class="ops-grid">
      <div class="op-card">
        <div class="op-card-title">💰 Deposit</div>
        <div class="op-row">
          <input type="number" id="dep-amount" placeholder="Amount (₹)" min="1">
          <button class="btn btn-green btn-sm" onclick="doDeposit('${num}')">Deposit</button>
        </div>
      </div>
      <div class="op-card">
        <div class="op-card-title">💸 Withdraw</div>
        <div class="op-row">
          <input type="number" id="wd-amount" placeholder="Amount (₹)" min="1">
          <button class="btn btn-red btn-sm" onclick="doWithdraw('${num}')">Withdraw</button>
        </div>
      </div>
      ${isSavings ? `
      <div class="op-card">
        <div class="op-card-title">📈 Apply Interest</div>
        <div class="op-row">
          <input type="number" id="int-months" placeholder="Months" min="1" max="120" value="12">
          <button class="btn btn-primary btn-sm" onclick="doInterest('${num}')">Apply</button>
        </div>
      </div>` : ''}
      <div class="op-card">
        <div class="op-card-title">↩ Undo Last</div>
        <div style="margin-top:0.5rem;font-size:0.75rem;color:var(--mid);">
          Reverses the most recent transaction (LIFO stack).
        </div>
        <div class="btn-row" style="margin-top:0.8rem;">
          <button class="btn btn-outline btn-sm" onclick="doUndo('${num}')">Undo Transaction</button>
        </div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="card">
      <div class="card-title" style="display:flex;justify-content:space-between;align-items:center;">
        Transaction History
        <div style="display:flex;gap:0.4rem;">
          <button class="btn btn-outline btn-sm" onclick="sortTxnTable('${num}','date')">By Date</button>
          <button class="btn btn-outline btn-sm" onclick="sortTxnTable('${num}','amount')">By Amount</button>
        </div>
      </div>
      <div id="txn-table">${renderTxnTable(txns)}</div>
    </div>
  `;
}

/** Render the transaction history table HTML */
function renderTxnTable(txns) {
  if (!txns.length) return '<div class="empty-state"><p>No transactions yet</p></div>';
  return `
    <table>
      <thead><tr>
        <th>ID</th><th>Type</th><th>Description</th>
        <th>Amount</th><th>Balance After</th><th>Date</th>
      </tr></thead>
      <tbody>
        ${txns.map(t => `
          <tr>
            <td><code style="font-size:0.65rem;">${t.id}</code></td>
            <td><span class="tag tag-${typeTagColor(t.type)}">${t.type.toUpperCase()}</span></td>
            <td style="font-size:0.8rem;">${t.description || '—'}</td>
            <td class="tx-${t.type}">${t.amount >= 0 ? '+' : ''}${Utils.formatCurrency(t.amount)}</td>
            <td style="font-weight:600;">${Utils.formatCurrency(t.balanceAfter)}</td>
            <td style="font-size:0.72rem;color:var(--mid);">${Utils.formatDate(t.date)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

/** Map transaction type to CSS tag color */
function typeTagColor(type) {
  const map = { deposit: 'green', withdraw: 'red', interest: 'blue', overdraft: 'red', undo: 'gold' };
  return map[type] || 'gold';
}

/** Re-sort and re-render transaction table */
function sortTxnTable(num, by) {
  const a = bank.getAccount(num);
  if (!a) return;
  document.getElementById('txn-table').innerHTML = renderTxnTable(a.getStatement(by, true));
}

//BANKING OPERATIONS

function doDeposit(num) {
  try {
    const a   = bank.getAccount(num);
    const amt = parseFloat(document.getElementById('dep-amount').value);
    Utils.validateAmount(amt);
    a.deposit(amt);
    toast(`Deposited ${Utils.formatCurrency(amt)} to ${a.holderName}`, 'success');
    renderAccountDetail(num);
    renderSidebar();
    renderDashboard();
  } catch (e) { toast(e.message, 'error'); }
}

function doWithdraw(num) {
  try {
    const a   = bank.getAccount(num);
    const amt = parseFloat(document.getElementById('wd-amount').value);
    Utils.validateAmount(amt);
    a.withdraw(amt);
    toast(`Withdrawn ${Utils.formatCurrency(amt)} from ${a.holderName}`, 'success');
    renderAccountDetail(num);
    renderSidebar();
    renderDashboard();
  } catch (e) { toast(e.message, 'error'); }
}

function doInterest(num) {
  try {
    const a      = bank.getAccount(num);
    const months = parseInt(document.getElementById('int-months').value) || 12;
    if (months < 1 || months > 360) throw new Error('Months must be between 1 and 360.');
    const interest = a.applyInterest(months);
    toast(`Applied ${Utils.formatCurrency(interest)} interest`, 'success');
    renderAccountDetail(num);
    renderSidebar();
    renderDashboard();
  } catch (e) { toast(e.message, 'error'); }
}

function doUndo(num) {
  try {
    const a  = bank.getAccount(num);
    const tx = a.undoLastTransaction();
    toast(`Undone: ${tx.description}`, 'success');
    renderAccountDetail(num);
    renderSidebar();
    renderDashboard();
  } catch (e) { toast(e.message, 'error'); }
}

//REPORTS
function renderReports() {
  const rc       = document.getElementById('report-content');
  const accounts = bank.getAllAccounts();

  if (!accounts.length) {
    rc.innerHTML = `<div class="empty-state">
      <div class="empty-icon">📊</div><p>Create accounts to generate reports</p>
    </div>`;
    return;
  }

  const r              = bank.generateReport();
  const topBySavings   = Utils.sortByBalance(r.savings);
  const topByCurrent   = Utils.sortByBalance(r.current);

  rc.innerHTML = `
    <div class="stat-grid" style="grid-template-columns:repeat(4,1fr);">
      <div class="stat-box gold">
        <div class="stat-label">Savings Accounts</div>
        <div class="stat-val">${r.savings.length}</div>
      </div>
      <div class="stat-box blue">
        <div class="stat-label">Current Accounts</div>
        <div class="stat-val">${r.current.length}</div>
      </div>
      <div class="stat-box green">
        <div class="stat-label">Total Deposits</div>
        <div class="stat-val" style="font-size:1.1rem;">${Utils.formatCurrency(r.deposits)}</div>
      </div>
      <div class="stat-box" style="border-top-color:var(--red)">
        <div class="stat-label">Total Withdrawals</div>
        <div class="stat-val" style="font-size:1.1rem;">${Utils.formatCurrency(r.withdrawals)}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Summary</div>
      <div class="report-section">
        <div class="report-row"><span>Total Accounts</span><strong>${r.accounts.length}</strong></div>
        <div class="report-row"><span>Net Balance (system-wide)</span><strong>${Utils.formatCurrency(r.totalBal)}</strong></div>
        <div class="report-row"><span>Total Transactions</span><strong>${r.totalTxns}</strong></div>
        <div class="report-row"><span>Interest Paid Out</span><strong>${Utils.formatCurrency(r.interest)}</strong></div>
        <div class="report-row"><span>Net Flow (deposits − withdrawals)</span><strong>${Utils.formatCurrency(r.deposits - r.withdrawals)}</strong></div>
      </div>
    </div>

    ${topBySavings.length ? `
    <div class="card">
      <div class="card-title">Savings Accounts — Ranked by Balance</div>
      ${topBySavings.map((a, i) => `
        <div class="rank-row" onclick="openAccount('${a.accountNumber}')" style="cursor:pointer">
          <div class="rank-pos${i < 3 ? ' top' : ''}">#${i + 1}</div>
          <div class="rank-info">
            <div class="rank-name">${a.holderName}</div>
            <div class="rank-type">${a.accountNumber} · Rate: ${a.interestRate}%</div>
          </div>
          <div class="rank-bal">${Utils.formatCurrency(a.balance)}</div>
        </div>
      `).join('')}
    </div>` : ''}

    ${topByCurrent.length ? `
    <div class="card">
      <div class="card-title">Current Accounts — Ranked by Balance</div>
      ${topByCurrent.map((a, i) => `
        <div class="rank-row" onclick="openAccount('${a.accountNumber}')" style="cursor:pointer">
          <div class="rank-pos${i < 3 ? ' top' : ''}">#${i + 1}</div>
          <div class="rank-info">
            <div class="rank-name">${a.holderName}</div>
            <div class="rank-type">${a.accountNumber} · OD: ${Utils.formatCurrency(a.overdraftLimit)}</div>
          </div>
          <div class="rank-bal${a.balance < 0 ? ' negative' : ''}">${Utils.formatCurrency(a.balance)}</div>
        </div>
      `).join('')}
    </div>` : ''}
  `;
}

//SERVICE QUEUE
function renderQueue() {
  const pending   = bank.getQueue();
  const processed = bank.getProcessed();
  document.getElementById('q-count').textContent = pending.length;

  const qEl = document.getElementById('queue-list');
  qEl.innerHTML = !pending.length
    ? `<div class="empty-state"><div class="empty-icon">⇌</div><p>No pending requests</p></div>`
    : pending.map((r, i) => `
        <div class="queue-item">
          <div class="q-num">${i + 1}</div>
          <div class="q-info">
            <div class="q-title">${r.name} — ${r.type}</div>
            <div class="q-sub">
              ${r.amount ? 'Amount: ' + Utils.formatCurrency(r.amount) + ' · ' : ''}
              Added: ${Utils.formatDate(r.addedAt)}
            </div>
          </div>
          <span class="tag tag-gold">PENDING</span>
        </div>
      `).join('');

  const pEl = document.getElementById('processed-list');
  pEl.innerHTML = !processed.length
    ? `<div class="empty-state"><p>No requests processed yet</p></div>`
    : [...processed].reverse().map(r => `
        <div class="queue-item">
          <div class="q-num" style="background:var(--green)">✓</div>
          <div class="q-info">
            <div class="q-title">${r.name} — ${r.type}</div>
            <div class="q-sub">
              ${r.amount ? 'Amount: ' + Utils.formatCurrency(r.amount) + ' · ' : ''}
              Processed: ${Utils.formatDate(r.processedAt)}
            </div>
          </div>
          <span class="tag tag-green">DONE</span>
        </div>
      `).join('');
}

function enqueueRequest() {
  const name   = document.getElementById('q-name').value.trim();
  const type   = document.getElementById('q-type').value;
  const amount = parseFloat(document.getElementById('q-amount').value) || 0;
  if (!name) { toast('Enter a customer name.', 'error'); return; }
  bank.enqueueRequest({ name, type, amount: amount || null, addedAt: new Date() });
  document.getElementById('q-name').value   = '';
  document.getElementById('q-amount').value = '';
  toast(`Request added: ${name} — ${type}`, 'success');
  renderQueue();
}

function processNext() {
  const req = bank.processNext();
  if (!req) { toast('Queue is empty.', 'error'); return; }
  toast(`Processed: ${req.name} — ${req.type}`, 'success');
  renderQueue();
}

function clearQueue() {
  bank.clearQueue();
  toast('Queue cleared.');
  renderQueue();
}


//SEED DEMO DATA
(function seedDemo() {
  try {
    const s1 = new SavingsAccount('Priya Mehta', 85000, 6.5, '9812345678');
    s1.deposit(15000);
    s1.applyInterest(6);

    const s2 = new SavingsAccount('Arjun Singh', 42000, 4.5, '9876543210');
    s2.deposit(8000);
    s2.withdraw(5000);

    const c1 = new CurrentAccount('Nexus Textiles Ltd', 250000, 100000, '9900112233');
    c1.deposit(75000);
    c1.withdraw(300000); // triggers overdraft

    const c2 = new CurrentAccount('Ravi Kumar', 30000, 50000, '9988776655');
    c2.deposit(20000);

    bank.addAccount(s1);
    bank.addAccount(s2);
    bank.addAccount(c1);
    bank.addAccount(c2);

    bank.enqueueRequest({ name: 'Anjali Desai', type: 'Loan Application', amount: 500000, addedAt: new Date() });
    bank.enqueueRequest({ name: 'Rohit Verma',  type: 'KYC Update',       amount: null,   addedAt: new Date() });
  } catch (e) {
    console.warn('Seed error:', e);
  }

  renderSidebar();
  renderDashboard();
})();
