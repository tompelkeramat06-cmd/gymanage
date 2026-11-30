
const KEY = 'gym_manage_data_v1';
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

let data = {
  income: [],
  expenses: [],
  savings: [],
  bills: [],
  approvals: [],
  cards: []
};

let page = 'overview';
let content = document.getElementById('content');
let currentUser = null;

async function initCloud() {
  const { data: sessionData } = await db.auth.getSession();
  currentUser = sessionData.session?.user || null;

  if (!currentUser) {
    showAuth();
    return;
  }

  await loadCloud();
  render();

  db.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;
    if (!currentUser) showAuth();
  });
}

function showAuth() {
  document.body.innerHTML = `
    <div style="min-height:100vh;display:grid;place-items:center;padding:20px">
      <div class="card" style="width:100%;max-width:420px">
        <h1>GyManage</h1>
        <p>Cloud Finance Management</p>
        <form id="authForm">
          <div class="field">
            <label>Email</label>
            <input name="email" type="email" required>
          </div>
          <div class="field">
            <label>Password</label>
            <input name="password" type="password" minlength="6" required>
          </div>
          <button class="primary" style="width:100%">Login</button>
        </form>
        <button id="signup" class="secondary" style="width:100%;margin-top:10px">
          Buat akun
        </button>
        <p id="authMsg"></p>
      </div>
    </div>
  `;

  document.getElementById('authForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await db.auth.signInWithPassword({
      email: f.get('email'),
      password: f.get('password')
    });

    if (error) {
      document.getElementById('authMsg').textContent = error.message;
      return;
    }

    location.reload();
  };

  document.getElementById('signup').onclick = async () => {
    const f = new FormData(document.getElementById('authForm'));
    const email = f.get('email');
    const password = f.get('password');

    if (!email || !password || password.length < 6) {
      document.getElementById('authMsg').textContent =
        'Masukkan email dan password minimal 6 karakter.';
      return;
    }

    const { error } = await db.auth.signUp({ email, password });

    document.getElementById('authMsg').textContent =
      error ? error.message : 'Pendaftaran berhasil. Periksa email jika verifikasi diperlukan.';
  };
}

async function loadCloud() {
  const { data: rows, error } = await db
    .from('transactions')
    .select('*')
    .eq('user_id', currentUser.id);

  if (error) {
    alert('Gagal memuat transaksi: ' + error.message);
    return;
  }

  data.income = [];
  data.expenses = [];
  data.savings = [];

  for (const x of rows || []) {
    const item = {
      id: x.id,
      title: x.title,
      category: x.category,
      amount: Number(x.amount),
      date: x.date,
      note: x.note || ''
    };

    if (x.type === 'income') data.income.push(item);
    if (x.type === 'expense') data.expenses.push(item);
    if (x.type === 'savings') data.savings.push(item);
  }

  await loadOtherTables();
}

async function loadOtherTables() {
  const tables = [
    ['bills', 'bills'],
    ['approvals', 'approvals'],
    ['cards', 'company_cards']
  ];

  for (const [key, table] of tables) {
    const { data: rows, error } = await db
      .from(table)
      .select('*')
      .eq('user_id', currentUser.id);

    if (error) {
      console.error('Gagal memuat ' + table, error);
      continue;
    }

    data[key] = rows || [];
  }
}

async function cloudSave() {
  if (!currentUser) return;

  const transactions = [
    ...data.income.map(x => ({ ...x, type: 'income' })),
    ...data.expenses.map(x => ({ ...x, type: 'expense' })),
    ...data.savings.map(x => ({ ...x, type: 'savings' }))
  ].map(x => ({
    id: x.id,
    user_id: currentUser.id,
    type: x.type,
    title: x.title,
    category: x.category || '',
    amount: x.amount,
    date: x.date || null,
    note: x.note || ''
  }));

  const tables = [
    { table: 'transactions', rows: transactions },
    {
      table: 'bills',
      rows: data.bills.map(x => ({
        ...x,
        user_id: currentUser.id
      }))
    },
    {
      table: 'approvals',
      rows: data.approvals.map(x => ({
        ...x,
        user_id: currentUser.id
      }))
    },
    {
      table: 'company_cards',
      rows: data.cards.map(x => ({
        ...x,
        user_id: currentUser.id
      }))
    }
  ];

  for (const item of tables) {
    if (!item.rows.length) continue;

    const { error } = await db
      .from(item.table)
      .upsert(item.rows);

    if (error) {
      console.error('Gagal menyimpan ' + item.table, error);
      alert('Gagal menyimpan ' + item.table + ': ' + error.message);
      return;
    }
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
  render();
  cloudSave();
}

function money(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

function monthItems(arr) {
  const now = new Date();
  return arr.filter(x => {
    const d = new Date(x.date || Date.now());
    return d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
  });
}

function totals() {
  const i = monthItems(data.income).reduce((a,x) => a + Number(x.amount), 0);
  const e = monthItems(data.expenses).reduce((a,x) => a + Number(x.amount), 0);
  const s = monthItems(data.savings).reduce((a,x) => a + Number(x.amount), 0);
  return { i, e, s, b: i - e - s };
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;',
    '"':'&quot;', "'":'&#39;'
  }[c]));
}

function stat(label, val, icon, hint = 'Bulan ini') {
  return `<div class="card">
    <div class="statlabel"><span>${label}</span><span>${icon}</span></div>
    <div class="statvalue">${money(val)}</div>
    <div class="hint">${hint}</div>
  </div>`;
}

function listTable(arr, type) {
  if (!arr.length) return '<div class="empty">Belum ada data.</div>';

  return `<div class="tablewrap"><table>
    <thead><tr><th>Nama</th><th>Kategori</th><th>Tanggal</th><th>Jumlah</th>
    ${type === 'approvals' ? '<th>Status</th><th>Aksi</th>' : ''}
    </tr></thead>
    <tbody>${arr.slice().reverse().map(x => `<tr>
      <td><strong>${esc(x.title)}</strong></td>
      <td>${esc(x.category || '—')}</td>
      <td>${x.date || '—'}</td>
      <td><strong>${money(x.amount)}</strong></td>
      ${type === 'approvals' ? `<td>${esc(x.status)}</td>
      <td>${x.status === 'pending' ?
        `<button onclick="approve('${x.id}','approved')">Setujui</button>
         <button onclick="approve('${x.id}','rejected')">Tolak</button>` : '—'}</td>` : ''}
    </tr>`).join('')}</tbody>
  </table></div>`;
}

function render() {
  if (!currentUser) return;

  const heading = document.getElementById('heading');
  if (!heading || !content) return;

  const names = {
    overview:'Overview',
    expenses:'Pengeluaran',
    income:'Pemasukan',
    savings:'Tabungan',
    approvals:'Persetujuan',
    bills:'Tagihan',
    cards:'Kartu perusahaan',
    settings:'Pengaturan'
  };

  heading.textContent = names[page] || 'GyManage';
  const t = totals();

  if (page === 'overview') {
    content.innerHTML = `
      <div class="grid stats">
        ${stat('Pemasukan',t.i,'↙')}
        ${stat('Pengeluaran',t.e,'↗')}
        ${stat('Tabungan',t.s,'◉')}
        ${stat('Saldo bersih',t.b,'✦')}
      </div>
      <div class="grid two">
        <div class="card">
          <h2>Ringkasan bulan ini</h2>
          <p>Pemasukan: <b>${money(t.i)}</b></p>
          <p>Pengeluaran: <b>${money(t.e)}</b></p>
          <p>Tabungan: <b>${money(t.s)}</b></p>
          <div class="notice">Saldo bersih: <b>${money(t.b)}</b></div>
        </div>
        <div class="card">
          <h2>Quick actions</h2>
          <button class="primary" onclick="openForm('expense')">Tambah pengeluaran</button>
          <button class="primary" onclick="openForm('income')">Catat pemasukan</button>
          <button class="primary" onclick="openForm('saving')">Tambah tabungan</button>
        </div>
      </div>
      <div class="card" style="margin-top:16px">
        <h2>Transaksi terbaru</h2>
        ${listTable([...data.income,...data.expenses,...data.savings], 'transactions')}
      </div>`;
  } else if (['expenses','income','savings'].includes(page)) {
    const arr = page === 'expenses' ? data.expenses :
      page === 'income' ? data.income : data.savings;
    const kind = page === 'expenses' ? 'expense' :
      page === 'income' ? 'income' : 'saving';

    content.innerHTML = `<div class="card">
      <div class="rowtop">
        <h2>${names[page]}</h2>
        <button class="primary" onclick="openForm('${kind}')">＋ Tambah</button>
      </div>
      ${listTable(arr)}
    </div>`;
  } else if (page === 'approvals') {
    content.innerHTML = `<div class="card">
      <div class="rowtop"><h2>Permintaan persetujuan</h2>
      <button class="primary" onclick="openForm('approval')">＋ Ajukan</button></div>
      ${listTable(data.approvals,'approvals')}
    </div>`;
  } else if (page === 'bills') {
    content.innerHTML = `<div class="card">
      <div class="rowtop"><h2>Tagihan & invoice</h2>
      <button class="primary" onclick="openForm('bill')">＋ Simpan tagihan</button></div>
      ${listTable(data.bills)}
    </div>`;
  } else if (page === 'cards') {
    content.innerHTML = `<div class="card">
      <h2>Kartu perusahaan</h2>
      <p>Catatan kartu dan batas pengeluaran.</p>
      <button class="primary" onclick="openForm('card')">＋ Daftarkan kartu</button>
      ${data.cards.map(x => `<p>${esc(x.title)} · Limit ${money(x.amount)}</p>`).join('')}
    </div>`;
  } else {
    content.innerHTML = `<div class="card">
      <h2>Pengaturan</h2>
      <p>Akun: ${esc(currentUser.email)}</p>
      <button class="secondary" onclick="exportData()">Export JSON</button>
      <button class="secondary" onclick="signOut()">Keluar</button>
    </div>`;
  }
}

function openForm(kind) {
  const labels = {
    expense:'Pengeluaran', income:'Pemasukan',
    saving:'Tabungan', approval:'Permintaan persetujuan',
    bill:'Simpan tagihan', card:'Kartu perusahaan'
  };

  document.getElementById('modalBody').innerHTML = `
    <h2>${labels[kind]}</h2>
    <form id="entry">
      <div class="field">
        <label>Nama / keterangan</label>
        <input name="title" required>
      </div>
      <div class="field">
        <label>Kategori / vendor</label>
        <input name="category">
      </div>
      <div class="field">
        <label>Jumlah (IDR)</label>
        <input name="amount" type="number" min="0" required>
      </div>
      <div class="field">
        <label>Tanggal</label>
        <input name="date" type="date"
          value="${new Date().toISOString().slice(0,10)}" required>
      </div>
      <div class="field">
        <label>Catatan</label>
        <textarea name="note"></textarea>
      </div>
      <button class="primary">Simpan</button>
    </form>`;

  document.getElementById('modal').classList.remove('hidden');

  document.getElementById('entry').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const x = {
      id: crypto.randomUUID(),
      title: f.get('title'),
      category: f.get('category'),
      amount: Number(f.get('amount')),
      date: f.get('date'),
      note: f.get('note'),
      status: 'pending'
    };

    const target = {
      expense:'expenses', income:'income',
      saving:'savings', approval:'approvals',
      bill:'bills', card:'cards'
    }[kind];

    data[target].push(x);
    closeModal();
    await cloudSave();
    render();
  };
}

function approve(id, status) {
  const x = data.approvals.find(a => a.id === id);
  if (!x) return;
  x.status = status;
  cloudSave().then(render);
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

async function signOut() {
  const { error } = await db.auth.signOut();
  if (error) {
    alert(error.message);
    return;
  }
  location.reload();
}

function exportData() {
  const blob = new Blob([JSON.stringify(data,null,2)], {
    type:'application/json'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'GyManage-export.json';
  a.click();
}

document.getElementById('nav').onclick = e => {
  const b = e.target.closest('button[data-page]');
  if (!b) return;
  page = b.dataset.page;
  document.querySelectorAll('nav button').forEach(x =>
    x.classList.toggle('active',x === b)
  );
  render();
};

document.getElementById('quickAdd').onclick = () => openForm('expense');
document.getElementById('close').onclick = closeModal;
document.getElementById('modal').onclick = e => {
  if (e.target.id === 'modal') closeModal();
};

initCloud();
