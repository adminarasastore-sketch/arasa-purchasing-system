import { supabase } from './supabase-client.js';

const formatRp = (angka) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(angka);
const unformatRp = (str) => parseFloat(str.replace(/\./g, '')) || 0;

document.addEventListener('DOMContentLoaded', async () => {
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) { window.location.replace('/'); return; }
    const purchasingUser = JSON.parse(sessionData);
    
    const tbody = document.getElementById('ledger-tbody');
    const saldoDisplay = document.getElementById('purchasing-saldo-display');

    // ==========================================
    // 1. LOGIKA BUKU KAS PURCHASING
    // ==========================================
    async function loadLedgerData() {
        const { data: mutasi, error } = await supabase
            .from('mutasi_kas')
            .select('*')
            .eq('status', 'APPROVED')
            .order('created_at', { ascending: true });
            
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

        if (saldoDisplay) saldoDisplay.innerText = `Rp ${formatRp(runningBalance)}`;
        processedMutasi.reverse(); 
        
        if (!tbody) return;
        tbody.innerHTML = '';
        if (processedMutasi.length === 0) { 
            tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 2rem;">Belum ada arus kas.</td></tr>`; 
            return; 
        }
        
        processedMutasi.forEach(m => {
            const tglStr = new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
            const inRp = m.tipe_transaksi === 'IN' ? formatRp(m.nom_parsed) : '-';
            const outRp = m.tipe_transaksi === 'OUT' ? formatRp(m.nom_parsed) : '-';
            
            tbody.innerHTML += `
                <tr>
                    <td style="white-space: nowrap; color: var(--text-muted); font-size: 0.75rem;">${tglStr}</td>
                    <td>${m.keterangan || m.kategori}</td>
                    <td class="text-in" style="text-align: right;">${inRp}</td>
                    <td class="text-out" style="text-align: right;">${outRp}</td>
                    <td class="text-balance" style="text-align: right;">${formatRp(m.saldo)}</td>
                </tr>
            `;
        });
    }

    // ==========================================
    // 2. REQUEST SALDO BARU OLEH PURCHASING
    // ==========================================
    const modalRequest = document.getElementById('modal-request-saldo');
    const formRequest = document.getElementById('form-request-saldo');
    const inputNomRequest = document.getElementById('input-nom-request');
    
    const btnBukaModal = document.getElementById('btn-buka-modal-request');
    const btnBatalRequest = document.getElementById('btn-batal-request');

    if (btnBukaModal) btnBukaModal.addEventListener('click', () => modalRequest.classList.add('active'));
    if (btnBatalRequest) btnBatalRequest.addEventListener('click', () => { modalRequest.classList.remove('active'); formRequest.reset(); });
    
    if (inputNomRequest) {
        inputNomRequest.addEventListener('input', function() {
            let val = this.value.replace(/[^,\d]/g, '');
            this.value = formatRp(val);
        });
    }

    if (formRequest) {
        formRequest.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnSubmit = document.getElementById('btn-submit-request');
            btnSubmit.disabled = true; btnSubmit.innerHTML = 'Mengirim...';
            
            const payload = {
                user_id: purchasingUser.id,
                tipe_transaksi: 'IN',
                kategori: 'TOPUP',
                nominal: unformatRp(inputNomRequest.value),
                keterangan: document.getElementById('input-desc-request').value.trim(),
                status: 'PENDING' // Menunggu ACC Admin
            };

            const { error } = await supabase.from('mutasi_kas').insert(payload);
            
            if (error) alert('Gagal mengirim request: ' + error.message);
            else { 
                alert('Request saldo berhasil dikirim ke Admin!'); 
                formRequest.reset(); 
                modalRequest.classList.remove('active'); 
            }
            
            btnSubmit.disabled = false; btnSubmit.innerText = 'Kirim Request';
        });
    }

    loadLedgerData();
});