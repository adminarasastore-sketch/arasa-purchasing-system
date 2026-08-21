import { supabase } from './supabase-client.js';

const formatRp = (angka) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(angka);
const unformatRp = (str) => parseFloat(str.replace(/\./g, '')) || 0;

document.addEventListener('DOMContentLoaded', async () => {
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) { window.location.replace('/'); return; }
    const adminUser = JSON.parse(sessionData);

    // ==========================================
    // LOGIKA TAB
    // ==========================================
    document.querySelectorAll('.history-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.history-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.history-tab-content').forEach(c => c.classList.remove('active'));
            
            const target = e.target.getAttribute('data-target');
            e.target.classList.add('active');
            document.getElementById('tab-' + target).classList.add('active');
        });
    });

    const pendingList = document.getElementById('pending-requests-list');
    const saldoDisplay = document.getElementById('admin-saldo-display');
    const tbodySummary = document.getElementById('ledger-summary-list');
    const tbodyFull = document.getElementById('ledger-full-tbody');

    let allMutasiData = [];

    // ==========================================
    // 1. PENDING REQUESTS
    // ==========================================
    async function loadPendingRequests() {
        try {
            const { data, error } = await supabase
                .from('mutasi_kas')
                .select('*, profiles(full_name)')
                .eq('status', 'PENDING')
                .eq('tipe_transaksi', 'IN')
                .order('created_at', { ascending: true });

            if (error) throw error;

            if (!data || data.length === 0) {
                pendingList.innerHTML = `<div style="font-size:0.8rem; color:var(--text-muted); text-align:center; padding: 1rem;">Tidak ada request saldo yang menunggu.</div>`;
                return;
            }

            pendingList.innerHTML = '';
            data.forEach(req => {
                const namaPurchasing = req.profiles ? req.profiles.full_name : 'Tim Purchasing';
                const tgl = req.created_at ? new Date(req.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':') : '-';
                
                pendingList.innerHTML += `
                    <div class="glass-card" style="padding: 1.2rem; margin-bottom: 0.8rem; display: flex; flex-direction: column; gap: 8px;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                            <span style="font-weight: 800; color: var(--text-dark);">${namaPurchasing}</span>
                            <span style="font-size: 0.75rem; color: var(--text-muted);"><i class="ph ph-clock"></i> ${tgl}</span>
                        </div>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">${req.keterangan || '-'}</div>
                        <div style="font-size: 1.3rem; font-weight: 900; color: var(--accent); letter-spacing: -0.5px;">Rp ${formatRp(req.nominal)}</div>
                        
                        <div style="display: flex; gap: 8px; margin-top: 4px; justify-content: flex-end; border-top: 1px dashed rgba(0,0,0,0.08); padding-top: 10px;">
                            <button onclick="window.accRequest('${req.id}')" class="glass-btn accent" style="padding: 6px 16px; font-size: 0.8rem; flex: none; width: auto;"><i class="ph ph-check"></i> ACC</button>
                            <button onclick="window.tolakRequest('${req.id}')" class="glass-btn btn-danger" style="padding: 6px 16px; font-size: 0.8rem; flex: none; width: auto;"><i class="ph ph-x"></i> Tolak</button>
                        </div>
                    </div>
                `;
            });
        } catch (err) {
            pendingList.innerHTML = `<div style="color:red; text-align:center; padding:1rem;">Error memuat request: ${err.message}</div>`;
        }
    }

    window.accRequest = async (id) => {
        if(!confirm("Setujui dan tambahkan saldo ini ke kas Purchasing?")) return;
        const { error } = await supabase.from('mutasi_kas').update({ status: 'APPROVED' }).eq('id', id);
        if(!error) { alert("Saldo berhasil ditambahkan!"); loadPendingRequests(); loadLedgerData(); }
        else alert("Gagal ACC: " + error.message);
    };
    window.tolakRequest = async (id) => {
        if(!confirm("Tolak request saldo ini?")) return;
        await supabase.from('mutasi_kas').update({ status: 'REJECTED' }).eq('id', id);
        loadPendingRequests();
    };

    // ==========================================
    // 2. MAIN DATA (BUKU KAS)
    // ==========================================
    async function loadLedgerData() {
        try {
            const { data: mutasi, error } = await supabase
                .from('mutasi_kas')
                .select('*')
                .eq('status', 'APPROVED')
                .order('created_at', { ascending: true });

            if (error) throw error;

            let runningBalance = 0;
            let processedMutasi = [];

            if (mutasi) {
                processedMutasi = mutasi.map(m => {
                    const nom = parseFloat(m.nominal) || 0;
                    if (m.tipe_transaksi === 'IN') runningBalance += nom;
                    else if (m.tipe_transaksi === 'OUT') runningBalance -= nom;
                    return { ...m, saldo: runningBalance, nom_parsed: nom };
                });
            }

            saldoDisplay.innerText = `Rp ${formatRp(runningBalance)}`;
            allMutasiData = processedMutasi;
            
            renderSummary();
            renderFullTable();
        } catch (err) {
            tbodySummary.innerHTML = `<div class="text-center" style="color:red; padding: 2rem;">Error: ${err.message}</div>`;
            tbodyFull.innerHTML = `<tr><td colspan="5" class="text-center" style="color:red; padding: 2rem;">Error: ${err.message}</td></tr>`;
        }
    }

    function renderSummary() {
        const latest5 = [...allMutasiData].reverse().slice(0, 5);
        tbodySummary.innerHTML = '';

        if (latest5.length === 0) {
            tbodySummary.innerHTML = `<div class="text-center text-muted" style="padding: 2rem;">Belum ada arus kas.</div>`;
            return;
        }

        latest5.forEach(m => {
            const tglStr = new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
            const desc = (m.keterangan || m.kategori).toLowerCase();
            
            // refactored logic: ubah teks 'rp' jadi 'Rp.' agar elegan
            let nominalStr = m.tipe_transaksi === 'IN' ? `+ Rp. ${formatRp(m.nom_parsed)}` : `- Rp. ${formatRp(m.nom_parsed)}`;
            let colorHex = m.tipe_transaksi === 'IN' ? '#16a34a' : '#ef4444';

            tbodySummary.innerHTML += `
                <div style="display: flex; border-bottom: 1px dashed rgba(0,0,0,0.1);">
                    <div style="flex: 1; padding: 12px; min-width: 220px;">
                        <div style="font-size: 0.75rem; color: var(--text-muted);">${tglStr}</div>
                        <div style="font-size: 1.15rem; font-weight: 900; color: ${colorHex}; margin: 2px 0; letter-spacing: -0.5px;">${nominalStr}</div>
                        <div style="font-size: 0.85rem; color: var(--text-dark);">${desc}</div>
                    </div>
                    <div style="position: sticky; right: 0; background: rgba(248, 246, 240, 0.95); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border-left: 1px solid rgba(0,0,0,0.05); padding: 12px 16px; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; min-width: 120px; box-shadow: -4px 0 12px rgba(0,0,0,0.03); z-index: 2;">
                        <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: lowercase;">saldo aktual</span>
                        <span style="font-size: 1rem; font-weight: 800; color: var(--primary);">Rp. ${formatRp(m.saldo)}</span>
                    </div>
                </div>
            `;
        });
    }

    function renderFullTable() {
        const searchVal = document.getElementById('filter-search-ledger').value.toLowerCase();
        const sortVal = document.getElementById('filter-sort-ledger').value;

        let filtered = allMutasiData.filter(m => {
            const desc = (m.keterangan || m.kategori).toLowerCase();
            return desc.includes(searchVal);
        });

        if (sortVal === 'desc') {
            filtered.reverse(); 
        }

        tbodyFull.innerHTML = '';

        if (filtered.length === 0) {
            tbodyFull.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 2rem;">Data tidak ditemukan.</td></tr>`;
            return;
        }

        filtered.forEach(m => {
            const tglStr = new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
            const inRp = m.tipe_transaksi === 'IN' ? formatRp(m.nom_parsed) : '-';
            const outRp = m.tipe_transaksi === 'OUT' ? formatRp(m.nom_parsed) : '-';

            // refactored logic: add sticky class to target td
            tbodyFull.innerHTML += `
                <tr>
                    <td style="white-space: nowrap; color: var(--text-muted); font-size: 0.75rem;">${tglStr}</td>
                    <td>${m.keterangan || m.kategori}</td>
                    <td class="col-in text-in" style="text-align: right;">${inRp}</td>
                    <td class="col-out text-out" style="text-align: right;">${outRp}</td>
                    <td class="col-saldo text-balance" style="text-align: right;">${formatRp(m.saldo)}</td>
                </tr>
            `;
        });
    }

    document.getElementById('filter-search-ledger').addEventListener('input', renderFullTable);
    document.getElementById('filter-sort-ledger').addEventListener('change', renderFullTable);

    // ==========================================
    // 3. TOPUP MANUAL
    // ==========================================
    const modalTopup = document.getElementById('modal-topup');
    const formTopup = document.getElementById('form-topup');
    const inputNom = document.getElementById('input-nom-topup');
    
    document.getElementById('btn-topup-manual').addEventListener('click', () => modalTopup.classList.add('active'));
    document.getElementById('btn-batal-topup').addEventListener('click', () => { modalTopup.classList.remove('active'); formTopup.reset(); });
    
    inputNom.addEventListener('input', function() {
        let val = this.value.replace(/[^,\d]/g, '');
        this.value = formatRp(val);
    });

    formTopup.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btnSubmit = document.getElementById('btn-submit-topup');
        btnSubmit.disabled = true; btnSubmit.innerHTML = 'Memproses...';
        
        const payload = {
            user_id: adminUser.id,
            tipe_transaksi: 'IN',
            kategori: 'TOPUP',
            nominal: unformatRp(inputNom.value),
            keterangan: document.getElementById('input-desc-topup').value.trim(),
            status: 'APPROVED'
        };

        const { error } = await supabase.from('mutasi_kas').insert(payload);
        
        if (error) alert('Gagal topup: ' + error.message);
        else { formTopup.reset(); modalTopup.classList.remove('active'); loadLedgerData(); }
        
        btnSubmit.disabled = false; btnSubmit.innerText = 'Simpan';
    });

    loadPendingRequests();
    loadLedgerData();
});