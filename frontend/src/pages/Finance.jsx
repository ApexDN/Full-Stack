import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const DEMO_EVENT = '665a1f2b8c9d4e0012345001';

// Colours and fonts from the Stitch "expenses_p_l" screen
export const c = { bg: '#15121B', panel: '#100D16', line: '#4A4455', text: '#E8DFEE', muted: '#CCC3D8', purple: '#7D39EB', lime: '#C5FE32', red: '#FFB4AB', lilac: '#D3BBFF', orange: '#F7B98B' };
const pill = { padding: '4px 14px', borderRadius: 999, fontWeight: 600, fontSize: 13 };
const primary = { padding: '10px 22px', border: 0, borderRadius: 999, background: '#D4FC62', color: '#1E2A00', fontWeight: 600, cursor: 'pointer', marginRight: 8 };
const head = { fontFamily: 'Outfit, sans-serif', margin: '0 0 12px' };
const box = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 16, padding: 24 };
const input = { padding: 9, border: `1px solid ${c.line}`, borderRadius: 8, background: c.bg, color: c.text, marginRight: 8, marginBottom: 8 };
const button = { padding: '9px 14px', border: 0, borderRadius: 999, background: c.purple, color: '#fff', cursor: 'pointer', marginRight: 8 };
const ghost = { ...button, background: 'transparent', border: `1px solid ${c.line}`, color: c.text };
const cell = { padding: '10px 8px', borderBottom: `1px solid ${c.line}`, textAlign: 'left' };
const money = (n) => 'Rs. ' + Number(n || 0).toLocaleString();

const emptyExpense = { description: '', category: '', amount: '', status: 'Pending', supplierId: '' };
const emptySupplier = { name: '', contact: '', serviceCategory: '' };

// Greyed-out items are screens the team has not built yet
const MENU = [
  ['Workspace', [['Dashboard', 'dashboard', null], ['Event Wizard', 'add_circle', null], ['Calendar', 'calendar_month', null], ['2D Floor Plan', 'architecture', null]]],
  ['Talent & Stage', [['Performers', 'artist', null], ['Smart Suggestions', 'auto_awesome', null], ['Live Stage Console', 'timer', '/console']]],
  ['Operations', [['Tasks & Templates', 'checklist', '/tasks'], ['Expenses & P&L', 'receipt_long', '/finance'], ['Gate Check-in', 'qr_code_scanner', '/checkin'], ['Notifications', 'notifications', '/notifications']]]
];

// Animations shared by my two screens
export const motionCss = `
@keyframes amashaIn { from { opacity:0; transform:translateY(10px); filter:blur(6px) } to { opacity:1; transform:none; filter:none } }
.amasha-page { animation: amashaIn 350ms cubic-bezier(.22,1,.36,1) both }
.amasha-page button { transition: transform .12s ease, opacity .15s ease, background-color .15s ease }
.amasha-page button:active:not(:disabled) { transform: scale(.97) }
.amasha-card { transition: transform .2s ease, box-shadow .2s ease }
.amasha-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(125,57,235,.25) }
@media (hover:hover) and (pointer:fine) { .amasha-page, .amasha-page * { cursor:none !important } }
@media (prefers-reduced-motion: reduce) { .amasha-page { animation:none !important } .amasha-page button, .amasha-card { transition:none !important } }
`;

// Lets the team's scroll-top and pull-to-refresh follow this page's window scrolling
export const scrollMarker = <div className="home-main-scroll" ref={(el) => el && Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => window.scrollY })} />;

function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setValue(target || 0); return undefined; }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / duration));
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function Money({ value }) {
  return money(useCountUp(value));
}

export function Sidebar({ active, unread }) {
  return (
      <nav aria-label="Organizer navigation" style={{ width: 240, flexShrink: 0, padding: 16, background: c.panel, borderRight: `1px solid ${c.line}` }}>
        <h2 style={{ ...head, display: 'flex', alignItems: 'center', gap: 10 }}><img src="/marquee-logo.png" alt="" width="36" height="36" />Marquee</h2>
        {MENU.map(([group, items]) => <div key={group}>
          <p style={{ color: c.muted, fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>{group}</p>
          {items.map(([label, icon, to]) => {
            const content = <><span className="material-symbols-outlined">{icon}</span>{label}
              {to === '/notifications' && unread > 0 && <b style={{ marginLeft: 'auto', background: c.lime, color: c.bg, borderRadius: 999, padding: '2px 9px', fontSize: 12 }}>{unread}</b>}</>;
            const style = { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, textDecoration: 'none', color: c.text, opacity: to ? 1 : 0.75, ...(to === active && { background: '#2C2832', color: c.lilac }) };
            return to ? <Link key={label} to={to} style={style}>{content}</Link> : <span key={label} style={style}>{content}</span>;
          })}
        </div>)}
      </nav>
  );
}

export default function Finance() {
  const { eventId: routeId } = useParams();
  const [eventId, setEventId] = useState(routeId || DEMO_EVENT);
  const [summary, setSummary] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [category, setCategory] = useState('');
  const [budget, setBudget] = useState('');
  const [expense, setExpense] = useState(emptyExpense);
  const [supplier, setSupplier] = useState(emptySupplier);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  async function api(path, method = 'GET', body) {
    const res = await fetch(`${API_URL}/events/${eventId.trim()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || 'Request failed');
    return json.data;
  }

  async function load() {
    const [s, e, p] = await Promise.all([api('/finance-summary'), api('/expenses'), api('/suppliers')]);
    setSummary(s); setExpenses(e); setSuppliers(p);
  }

  // Runs an action, then reloads the page data
  async function run(action) {
    setError('');
    try { if (action) await action(); await load(); } catch (err) { setError(err.message); }
  }

  useEffect(() => { run(); }, []); // load as soon as the page opens

  // Reload when a live notification arrives
  useEffect(() => {
    const socket = io(API_URL.replace(/\/api$/, ''), { auth: { token: localStorage.getItem('token') } });
    socket.on('notification.new', () => run());
    return () => socket.disconnect();
  }, [eventId]);

  // Adds a new record, or updates it when it already has an _id
  const save = (path, item) => api(item._id ? `${path}/${item._id}` : path, item._id ? 'PUT' : 'POST', item);

  const remove = (path, id) => window.confirm('Delete this record?') && run(() => api(`${path}/${id}`, 'DELETE'));

  const field = (item, setItem, name, label, type = 'text') => (
    <input style={input} type={type} min="0" placeholder={label} aria-label={label} required={['name', 'description', 'category', 'amount'].includes(name)}
      value={item[name]} onChange={(e) => setItem({ ...item, [name]: e.target.value })} />
  );

  const total = (list) => list.reduce((sum, x) => sum + x.amount, 0);
  const categories = [...new Set(expenses.map((x) => x.category))];
  const pending = expenses.filter((x) => x.status !== 'Paid');
  const shown = category ? expenses.filter((x) => x.category === category) : expenses;
  const supplierName = (id) => suppliers.find((s) => s._id === id)?.name;
  const cards = summary ? [
    ['Gross ticket revenue', summary.revenue, 'From ticket sales', c.lime],
    ['Total production cost', summary.totalExpenses, summary.budget ? `${Math.round((summary.totalExpenses / summary.budget) * 100)}% of ${money(summary.budget)} budget` : 'No budget set', c.text],
    ['Net profit', summary.profit, summary.profit < 0 ? 'Loss so far' : 'Profit so far', c.lilac],
    ['Pending payouts', total(pending), `${pending.length} unpaid`, c.orange]
  ] : [];

  const submitExpense = (e) => {
    e.preventDefault();
    run(async () => { await save('/expenses', { ...expense, supplierId: expense.supplierId || null }); setExpense(emptyExpense); });
  };

  // Downloads the rows shown in the table as a CSV file
  const exportCsv = () => {
    const quote = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [['Vendor / payee', 'Description', 'Category', 'Date', 'Amount', 'Status'],
      ...shown.map((x) => [supplierName(x.supplierId), x.description, x.category, x.date.slice(0, 10), x.amount, x.status])];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(quote).join(',')).join('\n')], { type: 'text/csv' }));
    link.download = 'expense-ledger.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="amasha-page" style={{ display: 'flex', background: `radial-gradient(circle at 0 0, #35215a, transparent 45%), ${c.bg}`, color: c.text, minHeight: '100vh', fontFamily: '"Hanken Grotesk", sans-serif' }}>
      <style>{'body { margin: 0 }' + motionCss}</style>
      {scrollMarker}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@600&family=Hanken+Grotesk:wght@400;600&display=swap" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" />
      <Sidebar active="/finance" />
      <div style={{ flex: 1, minWidth: 0 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '16px 24px', background: c.panel, borderBottom: `1px solid ${c.line}` }}>
        <div><Link to="/" style={{ color: c.muted, textDecoration: 'none' }}>Organizer</Link> &rsaquo; <b>Expenses &amp; P&amp;L</b></div>
        <div>
          <button style={ghost} onClick={exportCsv} disabled={!summary}>Export CSV Ledger</button>
          <button style={primary} onClick={() => setShowForm(!showForm)} disabled={!summary}>Log Expense</button>
        </div>
      </header>
      <main style={{ padding: 24, display: 'grid', gap: 16, alignContent: 'start' }}>
        <div>
          <h1 style={{ ...head, marginTop: 12 }}>Event P&amp;L &amp; Expense Ledger</h1>
          <p style={{ color: c.muted }}>Real-time ticket revenue, vendor payouts, and net margin.</p>
          {summary?.revenue > 0 && <span style={{ ...pill, background: '#E3F9E9', color: '#1F4D2E', marginRight: 8 }}>Net margin {((summary.profit / summary.revenue) * 100).toFixed(1)}%</span>}
          <input style={{ ...input, width: 250 }} aria-label="Event ID" value={eventId} onChange={(e) => setEventId(e.target.value)} />
          <button style={button} onClick={() => run()}>Load</button>
          {error && <p style={{ color: c.red }}>{error}</p>}
        </div>

        {!summary && !error && <div className="anim-shimmer" style={{ height: 140 }}>Loading</div>}

        {summary && <>
          <section className="anim-stagger" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {cards.map(([label, value, note, colour]) => <article key={label} className="amasha-card" style={box}>
              <div style={{ color: c.muted }}>{label}</div>
              <div style={{ ...head, fontSize: 28, margin: '6px 0', color: value < 0 ? c.red : colour }}><Money value={value} /></div>
              <small style={{ color: c.muted }}>{note}</small>
            </article>)}
          </section>

          <div className="anim-stagger" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
            <section style={{ ...box, flex: '1 1 260px' }}>
              <h2 style={head}>Budget vs. actual</h2>
              {categories.map((name, i) => {
                const spent = total(expenses.filter((x) => x.category === name));
                return <div key={name} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{name}</span><span>{money(spent)}</span></div>
                  <div style={{ background: c.line, borderRadius: 999, height: 8 }}>
                    <div style={{ width: `${Math.min(100, (spent / (summary.budget || summary.totalExpenses || 1)) * 100)}%`, height: 8, borderRadius: 999, background: i % 2 ? c.lime : c.lilac }} />
                  </div>
                </div>;
              })}
              <form onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/budget', 'PUT', { amount: budget }); setBudget(''); }); }}>
                <input style={input} type="number" min="0" required placeholder="New budget" aria-label="New budget" value={budget} onChange={(e) => setBudget(e.target.value)} />
                <button style={ghost}>Save budget</button>
              </form>
            </section>

            <section style={{ ...box, flex: '3 1 520px', overflowX: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><h2 style={head}>Expense &amp; Payout Ledger</h2><span style={{ color: c.muted }}>{shown.length} entries</span></div>
              {(showForm || expense._id) && <form onSubmit={submitExpense}>
                {field(expense, setExpense, 'description', 'Description')}
                {field(expense, setExpense, 'category', 'Category')}
                {field(expense, setExpense, 'amount', 'Amount', 'number')}
                <select style={input} aria-label="Supplier" value={expense.supplierId || ''} onChange={(e) => setExpense({ ...expense, supplierId: e.target.value })}>
                  <option value="">No supplier</option>
                  {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
                <select style={input} aria-label="Status" value={expense.status} onChange={(e) => setExpense({ ...expense, status: e.target.value })}>
                  <option>Pending</option><option>Approved</option><option>Paid</option>
                </select>
                <button style={primary}>{expense._id ? 'Save changes' : 'Log expense'}</button>
              </form>}
              <select style={input} aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((name) => <option key={name}>{name}</option>)}
              </select>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>{['Vendor / payee', 'Category', 'Date', 'Amount', 'Status', ''].map((h) => <th key={h} style={{ ...cell, color: c.muted }}>{h}</th>)}</tr></thead>
                <tbody>
                  {shown.map((x) => <tr key={x._id}>
                    <td style={cell}>{supplierName(x.supplierId) || x.description}</td>
                    <td style={cell}>{x.category}</td>
                    <td style={cell}>{new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td>
                    <td style={cell}>{money(x.amount)}</td>
                    <td style={cell}><span style={{ ...pill, ...(x.status === 'Paid' ? { background: '#E3F9E9', color: '#1F4D2E' } : x.status === 'Approved' ? { background: c.purple, color: '#fff' } : { background: '#FFF1CC', color: '#6B4A00' }) }}>{x.status}</span></td>
                    <td style={cell}><button style={ghost} onClick={() => setExpense(x)}>Edit</button><button style={ghost} onClick={() => remove('/expenses', x._id)}>Delete</button></td>
                  </tr>)}
                </tbody>
              </table>
            </section>
          </div>

          <section style={box}>
            <h2 style={head}>Suppliers</h2>
          <form onSubmit={(e) => { e.preventDefault(); run(async () => { await save('/suppliers', supplier); setSupplier(emptySupplier); }); }}>
            {field(supplier, setSupplier, 'name', 'Name')}
            {field(supplier, setSupplier, 'contact', 'Contact')}
            {field(supplier, setSupplier, 'serviceCategory', 'Service')}
            <button style={button}>{supplier._id ? 'Save changes' : 'Add supplier'}</button>
          </form>
          {suppliers.map((x) => <p key={x._id}>
            <b>{x.name}</b> {x.contact} {x.serviceCategory}{' '}
            <button style={ghost} onClick={() => setSupplier(x)}>Edit</button><button style={ghost} onClick={() => remove('/suppliers', x._id)}>Delete</button>
          </p>)}
          </section>
        </>}
      </main>
      </div>
    </div>
  );
}
