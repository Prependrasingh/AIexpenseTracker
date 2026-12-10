import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getToken, saveSession } from './api';
import './App.css';

const today = () => new Date().toLocaleDateString('en-CA');
const money = (value, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency: currency === 'RUPEES' ? 'INR' : currency, maximumFractionDigits: 2 }).format(Number(value || 0));
const fmtDate = value => value ? String(value).slice(0, 10) : '';
const nav = [
  ['dashboard', '▦', 'Dashboard'],
  ['transactions', '⇄', 'Transactions'],
  ['budgets', '◉', 'Budgets'],
  ['categories', '▤', 'Categories'],
  ['insights', '✦', 'AI insights'],
];
const emptyTransaction = () => ({ amount: '', type: 'expense', categoryId: '', transactionDate: today(), description: '', notes: '' });
const emptyBudget = () => ({ categoryId: '', amount: '', period: 'monthly', startDate: today().slice(0, 7) + '-01' });
function Alert({ kind = 'error', children, onClose }) { return <div role="alert" className={'alert ' + kind}>{children}<button onClick={onClose} aria-label="Dismiss notification">×</button></div>; }
function Empty({ text }) { return <div className="empty">{text}</div>; }
function Card({ title, subtitle, children, action }) { return <section className="panel"><header className="panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>; }
function Trend({ rows, currency }) {
  const values = rows.slice(-6);
  if (!values.length) return <Empty text="Add transactions to see your monthly cash flow." />;
  const max = Math.max(1, ...values.flatMap(v => [Number(v.income), Number(v.expense)]));
  return <div className="trend-chart">{values.map((v, i) => <div className="trend-item" key={i}>
    <div className="trend-bars"><div className="bar income" title={'Income: ' + money(v.income, currency)} style={{height: (Number(v.income) / max * 100) + '%'}} /><div className="bar expense" title={'Expenses: ' + money(v.expense, currency)} style={{height: (Number(v.expense) / max * 100) + '%'}} /></div>
    <span>{new Date(v.month).toLocaleDateString('en-IN', {month: 'short', year: '2-digit'})}</span>
  </div>)}</div>;
}
function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const data = await api('/auth/' + (mode === 'login' ? 'login' : 'register'), {method: 'POST', body: JSON.stringify(mode === 'login' ? {email: form.email, password: form.password} : {...form, currency: 'RUPEES'})});
      saveSession(data.token); onAuth(data.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="auth-page"><div className="auth-brand"><div className="brand-mark">◈</div><h1>Your money, in focus.</h1><p>Understand your spending, plan smarter budgets, and get useful AI-powered insights — all in one place.</p><div className="auth-visual"><span>✦</span><strong>Spend with clarity.</strong><small>Make every rupee count.</small></div></div>
    <section className="auth-card"><div className="auth-logo">◈ <strong>FinSight</strong></div><h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2><p className="muted">{mode === 'login' ? 'Sign in to see your financial overview.' : 'Start tracking your finances in minutes.'}</p>
    {error && <Alert onClose={() => setError('')}>{error}</Alert>}
    <form onSubmit={submit} className="stack">{mode === 'register' && <label>Full name<input required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={e => setForm({...form, name:e.target.value})} /></label>}
    <label>Email address<input type="email" required autoComplete="email" value={form.email} onChange={e => setForm({...form, email:e.target.value})} /></label>
    <label>Password<input type="password" minLength="6" required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={e => setForm({...form, password:e.target.value})} /></label>
    <button className="primary wide" disabled={busy}>{busy ? 'Please wait…' : (mode === 'login' ? 'Sign in' : 'Create account')}</button></form>
    <p className="switch-auth">{mode === 'login' ? 'New to FinSight?' : 'Already have an account?'} <button className="text-button" onClick={() => {setMode(mode === 'login' ? 'register' : 'login'); setError('');}}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p></section></main>;
}
export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(!!getToken());
  const [page, setPage] = useState('dashboard');
  const [summary, setSummary] = useState({});
  const [trend, setTrend] = useState([]);
  const [breakdown, setBreakdown] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [insights, setInsights] = useState([]);
  const [form, setForm] = useState(emptyTransaction);
  const [budgetForm, setBudgetForm] = useState(emptyBudget);
  const [categoryForm, setCategoryForm] = useState({name:'', type:'expense', color:'#6558e8'});
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState('');
  const [filter, setFilter] = useState({search:'', type:'all'});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const currency = user?.currency === 'RUPEES' || !user?.currency ? 'INR' : user.currency;
  const feedback = (message, kind = 'success') => setNotice({message, kind});
  const signout = useCallback(() => {clearSession(); setUser(null); setPage('dashboard');}, []);
  useEffect(() => {
    const unauthorized = () => signout();
    window.addEventListener('expense-unauthorized', unauthorized);
    if (getToken()) api('/auth/me').then(setUser).catch(signout).finally(() => setChecking(false));
    return () => window.removeEventListener('expense-unauthorized', unauthorized);
  }, [signout]);
  const refresh = useCallback(async () => {
    const endpoints = ['/dashboard/summary', '/dashboard/monthly-trend', '/dashboard/category-breakdown', '/transactions?limit=200', '/categories', '/budgets', '/insights'];
    const result = await Promise.allSettled(endpoints.map(url => api(url)));
    const setters = [setSummary, setTrend, setBreakdown, setTransactions, setCategories, setBudgets, setInsights];
    result.forEach((entry, i) => { if (entry.status === 'fulfilled') setters[i](entry.value); });
    if (result.some(entry => entry.status === 'rejected')) feedback('Some data could not be loaded. Try refreshing.', 'error');
  }, []);
  useEffect(() => { if (user) refresh(); }, [user, refresh]);
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const filtered = useMemo(() => transactions.filter(t => (filter.type === 'all' || t.type === filter.type) && (!filter.search || [t.description, t.category_name, t.notes].some(s => (s || '').toLowerCase().includes(filter.search.toLowerCase())))), [transactions, filter]);
  const openTransaction = (item = null) => {
    setEditing(item?.id || null);
    setForm(item ? {amount:item.amount, type:item.type, categoryId:String(item.category_id), transactionDate:fmtDate(item.transaction_date), description:item.description || '', notes:item.notes || ''} : emptyTransaction());
    setModal('transaction');
  };
  async function saveTransaction(e) {
    e.preventDefault();
    if (!form.categoryId) return feedback('Choose a category for this transaction.', 'error');
    setBusy(true);
    try {
      await api('/transactions' + (editing ? '/' + editing : ''), {method:editing ? 'PUT' : 'POST', body:JSON.stringify({...form, amount:Number(form.amount), categoryId:Number(form.categoryId)})});
      setModal(''); await refresh(); feedback(editing ? 'Transaction updated.' : 'Transaction added.');
    } catch(err) {feedback(err.message,'error');} finally {setBusy(false);}
  }
  async function removeTransaction(id) {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try { await api('/transactions/' + id, {method:'DELETE'}); await refresh(); feedback('Transaction deleted.'); } catch(err) {feedback(err.message,'error');}
  }
  async function saveBudget(e) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/budgets' + (editing ? '/' + editing : ''), {method:editing ? 'PUT' : 'POST', body:JSON.stringify(editing ? {amount:Number(budgetForm.amount)} : {...budgetForm, amount:Number(budgetForm.amount), categoryId:Number(budgetForm.categoryId)})});
      setModal(''); await refresh(); feedback('Budget saved.');
    } catch(err) {feedback(err.message,'error');} finally {setBusy(false);}
  }
  async function saveCategory(e) {
    e.preventDefault(); setBusy(true);
    try {await api('/categories', {method:'POST', body:JSON.stringify(categoryForm)}); setCategoryForm({name:'',type:'expense',color:'#6558e8'}); setModal(''); await refresh(); feedback('Category created.');}
    catch(err) {feedback(err.message,'error');} finally {setBusy(false);}
  }
  async function removeItem(route, id) {
    if (!window.confirm('Delete this ' + route.slice(0,-1) + '?')) return;
    try {await api('/' + route + '/' + id, {method:'DELETE'}); await refresh(); feedback('Deleted successfully.');} catch(err) {feedback(err.message,'error');}
  }
  async function generateInsight(type, categoryId) {
    setBusy(true);
    try { await api('/insights/generate', {method:'POST', body:JSON.stringify({type, categoryId})}); await refresh(); feedback('AI insight generated.'); }
    catch(err) { feedback(err.message, 'error'); } finally {setBusy(false);}
  }
  if (checking) return <div className="loading">Loading your workspace…</div>;
  if (!user) return <Auth onAuth={setUser}/>;
  const view = nav.find(n => n[0] === page)?.[2] || 'Dashboard';
  return <div className="shell">
    <aside className="sidebar"><div className="logo"><div className="brand-mark">◈</div><strong>FinSight</strong><small>AI</small></div><div className="nav-label">WORKSPACE</div><nav aria-label="Main navigation">{nav.map(([key, icon, label]) => <button className={'nav-item ' + (page === key ? 'active' : '')} key={key} onClick={() => setPage(key)}><span>{icon}</span>{label}</button>)}</nav>
    <div className="sidebar-bottom"><div className="side-tip"><span>✦ AI POWERED</span><strong>Better decisions start with data.</strong><p>See where your money goes and take control.</p></div><button className="logout" onClick={signout}>↪ Sign out</button></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> {view}</div><div className="profile"><span className="avatar">{(user.name || user.username || user.email || 'U').charAt(0).toUpperCase()}</span><span>{user.name || user.username || user.email}</span></div></header>
    <div className="content">{notice && <Alert kind={notice.kind} onClose={() => setNotice(null)}>{notice.message}</Alert>}
    {page === 'dashboard' && <><div className="page-title"><div><p className="eyebrow">FINANCIAL OVERVIEW</p><h1>Hello, {(user.name || user.username || 'there').split(' ')[0]} 👋</h1><p>Here's what your money has been doing.</p></div><button className="primary" onClick={() => openTransaction()}>+ Add transaction</button></div>
      <div className="stats"><article className="stat balance"><span>Total balance</span><strong>{money(summary.balance, currency)}</strong><small>All-time income minus expenses</small></article><article className="stat"><span>Monthly income</span><strong>{money(summary.income_this_month, currency)}</strong><small className="green">↗ This month</small></article><article className="stat"><span>Monthly expenses</span><strong>{money(summary.expense_this_month, currency)}</strong><small className="red">↘ This month</small></article><article className="stat"><span>Monthly savings</span><strong>{money(summary.balance_this_month, currency)}</strong><small>Income minus expenses</small></article></div>
      <div className="columns"><Card title="Cash flow" subtitle="Income vs. expenses over the last six recorded months"><div className="legend"><i className="dot green-bg"/> Income <i className="dot red-bg"/> Expenses</div><Trend rows={trend} currency={currency}/></Card><Card title="Spending by category" subtitle="All-time category totals"><div className="category-breakdown">{breakdown.filter(c => Number(c.total_spent)>0).slice(0,6).map(c => {const max = Math.max(1, ...breakdown.map(v => Number(v.total_spent))); return <div className="break-row" key={c.id}><div><span>{c.name}</span><strong>{money(c.total_spent, currency)}</strong></div><div className="progress"><span style={{width:(Number(c.total_spent)/max*100)+'%',background:c.color || '#6558e8'}}/></div></div>})}{!breakdown.some(c => Number(c.total_spent)>0) && <Empty text="No expenses recorded yet."/>}</div></Card></div>
      <Card title="Recent transactions" subtitle="Your latest financial activity" action={<button className="text-button" onClick={() => setPage('transactions')}>View all →</button>}><TransactionTable items={transactions.slice(0,6)} currency={currency} onEdit={openTransaction} onDelete={removeTransaction}/></Card></>}
    {page === 'transactions' && <><div className="page-title"><div><p className="eyebrow">YOUR ACTIVITY</p><h1>Transactions</h1><p>Track every rupee, in and out.</p></div><button className="primary" onClick={() => openTransaction()}>+ New transaction</button></div>
      <Card title="Transaction history" subtitle={filtered.length + ' matching records'} action={<div className="filters"><input aria-label="Search transactions" placeholder="Search transactions…" value={filter.search} onChange={e => setFilter({...filter,search:e.target.value})}/><select aria-label="Filter by type" value={filter.type} onChange={e => setFilter({...filter,type:e.target.value})}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option></select></div>}><TransactionTable items={filtered} currency={currency} onEdit={openTransaction} onDelete={removeTransaction}/></Card></>}
    {page === 'budgets' && <><div className="page-title"><div><p className="eyebrow">SPENDING LIMITS</p><h1>Budgets</h1><p>Set goals and stay in control.</p></div><button className="primary" onClick={() => {setEditing(null); setBudgetForm(emptyBudget()); setModal('budget');}}>+ Create budget</button></div><div className="budget-grid">{budgets.map(b => {const pct = Number(b.amount)>0 ? Number(b.spent)/Number(b.amount)*100 : 0; return <article className="panel budget-card" key={b.id}><div className="budget-head"><span className="category-icon" style={{background:b.color || '#6558e8'}}>◈</span><div><h2>{b.category_name}</h2><small>{b.period} budget</small></div></div><div className="budget-numbers"><strong>{money(b.spent,currency)}</strong><span>of {money(b.amount,currency)}</span></div><div className="progress large"><span className={pct >= 100 ? 'over' : ''} style={{width:Math.min(pct,100)+'%'}}/></div><div className="budget-foot"><span>{pct.toFixed(0)}% used</span><span>{money(Number(b.amount)-Number(b.spent),currency)} remaining</span></div><div className="actions"><button onClick={() => {setEditing(b.id);setBudgetForm({amount:b.amount,categoryId:b.category_id,period:b.period,startDate:fmtDate(b.start_date)});setModal('budget');}}>Edit</button><button className="danger-link" onClick={() => removeItem('budgets',b.id)}>Delete</button></div></article>})}</div>{budgets.length===0 && <Card title="No budgets yet"><Empty text="Create your first budget to monitor spending by category."/></Card>}</>}
    {page === 'categories' && <><div className="page-title"><div><p className="eyebrow">ORGANIZATION</p><h1>Categories</h1><p>Organize how money moves.</p></div><button className="primary" onClick={() => setModal('category')}>+ New category</button></div><div className="columns">{['expense','income'].map(type => <Card key={type} title={type==='expense'?'Expense categories':'Income categories'} subtitle="Categories attached to your account"><div className="cat-list">{categories.filter(c => c.type===type).map(c => <div className="cat-item" key={c.id}><span className="category-icon" style={{background:c.color || '#6558e8'}}>◈</span><span>{c.name}</span>{c.is_default && <small>Default</small>}<button aria-label={'Delete '+c.name} onClick={() => removeItem('categories',c.id)}>×</button></div>)}{!categories.some(c=>c.type===type) && <Empty text="No categories yet."/>}</div></Card>)}</div></>}
    {page === 'insights' && <><div className="page-title"><div><p className="eyebrow">INTELLIGENT ANALYSIS</p><h1>AI insights ✦</h1><p>Understand spending patterns with Gemini.</p></div><button className="primary" disabled={busy} onClick={() => generateInsight('monthly_summary')}>{busy?'Generating…':'✦ Generate monthly insight'}</button></div><div className="insight-actions"><button disabled={busy} onClick={() => generateInsight('savings_tips')}>✧ Get savings tips</button><select aria-label="Budget category for alert" id="insight-budget"><option value="">Choose budget for alert</option>{budgets.map(b=><option key={b.id} value={b.category_id}>{b.category_name}</option>)}</select><button disabled={busy} onClick={() => {const id=document.getElementById('insight-budget').value;if(id)generateInsight('budget_alert',Number(id));else feedback('Select a budget first.','error');}}>Check budget</button></div>
      <div className="insight-list">{insights.map(item => <Card key={item.id} title={item.insight_type.replaceAll('_',' ')} subtitle={new Date(item.created_at).toLocaleString()}><InsightContent data={item.content_json}/></Card>)}{!insights.length && <Card title="Insights will appear here"><Empty text="Generate your first analysis after recording some transactions. A Gemini API key is required on the backend."/></Card>}</div></>}
    </div></main>
    {modal && <div className="modal-overlay" onMouseDown={e => {if(e.target===e.currentTarget)setModal('');}}><section className="modal" role="dialog" aria-modal="true" aria-label={modal}><div className="modal-header"><h2>{modal==='transaction'?(editing?'Edit transaction':'Add transaction'):modal==='budget'?(editing?'Edit budget':'Create budget'):'New category'}</h2><button onClick={() => setModal('')} aria-label="Close">×</button></div>
      {modal==='transaction' && <form className="stack" onSubmit={saveTransaction}><label>Type<select value={form.type} onChange={e => setForm({...form,type:e.target.value,categoryId:''})}><option value="expense">Expense</option><option value="income">Income</option></select></label><label>Amount<input required min="0.01" step="0.01" type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>Category<select required value={form.categoryId} onChange={e=>setForm({...form,categoryId:e.target.value})}><option value="">Select category</option>{categories.filter(c=>c.type===form.type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Date<input required type="date" value={form.transactionDate} onChange={e=>setForm({...form,transactionDate:e.target.value})}/></label><label>Description<input maxLength="255" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Notes<textarea rows="2" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label><button disabled={busy} className="primary wide">{busy?'Saving…':'Save transaction'}</button></form>}
      {modal==='budget' && <form className="stack" onSubmit={saveBudget}>{!editing && <><label>Expense category<select required value={budgetForm.categoryId} onChange={e=>setBudgetForm({...budgetForm,categoryId:e.target.value})}><option value="">Select category</option>{expenseCategories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Period<select value={budgetForm.period} onChange={e=>setBudgetForm({...budgetForm,period:e.target.value})}><option value="monthly">Monthly</option><option value="weekly">Weekly</option></select></label><label>Start date<input required type="date" value={budgetForm.startDate} onChange={e=>setBudgetForm({...budgetForm,startDate:e.target.value})}/></label></>}<label>Budget limit<input required min="0.01" step="0.01" type="number" value={budgetForm.amount} onChange={e=>setBudgetForm({...budgetForm,amount:e.target.value})}/></label><button disabled={busy} className="primary wide">{busy?'Saving…':'Save budget'}</button></form>}
      {modal==='category' && <form className="stack" onSubmit={saveCategory}><label>Name<input required maxLength="100" value={categoryForm.name} onChange={e=>setCategoryForm({...categoryForm,name:e.target.value})}/></label><label>Type<select value={categoryForm.type} onChange={e=>setCategoryForm({...categoryForm,type:e.target.value})}><option value="expense">Expense</option><option value="income">Income</option></select></label><label>Color<input type="color" value={categoryForm.color} onChange={e=>setCategoryForm({...categoryForm,color:e.target.value})}/></label><button disabled={busy} className="primary wide">{busy?'Saving…':'Create category'}</button></form>}</section></div>}
  </div>;
}
function TransactionTable({items,currency,onEdit,onDelete}) {
  if(!items.length)return <Empty text="No transactions to show. Add your first entry to begin."/>;
  return <div className="table-wrap"><table><thead><tr><th>Transaction</th><th>Category</th><th>Date</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{items.map(t=><tr key={t.id}><td><strong>{t.description || (t.type==='income'?'Income':'Expense')}</strong><small>{t.notes || ''}</small></td><td><span className="category-pill">{t.category_name || 'Uncategorized'}</span></td><td>{fmtDate(t.transaction_date)}</td><td className={t.type==='income'?'positive':'negative'}>{t.type==='income'?'+':'−'}{money(t.amount,currency)}</td><td className="table-actions"><button aria-label="Edit transaction" onClick={()=>onEdit(t)}>Edit</button><button aria-label="Delete transaction" onClick={()=>onDelete(t.id)}>Delete</button></td></tr>)}</tbody></table></div>;
}
function InsightContent({data}) {
  if(!data || typeof data !== 'object')return <p>No structured insight available.</p>;
  return <div className="insight-content">{data.summary && <p>{data.summary}</p>}{data.insight && <p>{data.insight}</p>}{data.alertMessage && <p>{data.alertMessage}</p>}{data.overallSummary && <p>{data.overallSummary}</p>}{data.recommendation && <p><strong>Recommendation:</strong> {data.recommendation}</p>}
    {['highlights','concerns'].map(key=>Array.isArray(data[key])&&<div key={key}><h3>{key}</h3><ul>{data[key].map((v,i)=><li key={i}>{v}</li>)}</ul></div>)}
    {['recommendations','tips','budgets'].map(key=>Array.isArray(data[key])&&<div key={key}><h3>{key}</h3><div className="tip-grid">{data[key].map((v,i)=><div className="tip" key={i}><strong>{v.title || v.category}</strong><p>{v.detail || v.suggestion || v.insight}</p></div>)}</div></div>)}
    {data.healthScore != null && <p><strong>Financial health score:</strong> {data.healthScore}/100</p>}
    {data.potentialMonthlySavings != null && <p><strong>Potential monthly savings:</strong> {data.potentialMonthlySavings}</p>}
  </div>;
}
