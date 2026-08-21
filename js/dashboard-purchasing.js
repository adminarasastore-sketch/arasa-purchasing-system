import { supabase } from './supabase-client.js';

const formatRp = (angka) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(angka);
const unformatRp = (str) => parseFloat(str.replace(/\./g, '')) || 0;

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Validasi Sesi & Identitas Purchasing
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }
    const user = JSON.parse(sessionData);

    // Logika Sapaan Waktu Dinamis
    const jam = new Date().getHours();
    let sapaan = "Selamat Malam";
    if (jam >= 4 && jam < 11) sapaan = "Selamat Pagi";
    else if (jam >= 11 && jam < 15) sapaan = "Selamat Siang";
    else if (jam >= 15 && jam < 18) sapaan = "Selamat Sore";

    // Inject Nama & Sapaan User ke DOM
    const greetingContainer = document.querySelector('h2') || document.getElementById('greeting-time');
    if (greetingContainer && user.full_name) {
        greetingContainer.innerText = `Hallo, ${user.full_name}`;
    }

    // ==========================================
    // 2. SINKRONISASI SALDO AKTIF & LEDGER MUTASI
    // ==========================================
    const saldoEl = document.getElementById('saldo-aktif');
    const ledgerList = document.getElementById('ledger-list');
    
    async function loadDataKas() {
        try {
            const { data: mutasi, error } = await supabase
                .from('mutasi_kas')
                .select('*')
                .eq('status', 'APPROVED')
                .order('created_at', { ascending: true });

            if (error) {
                console.error("Gagal tarik mutasi:", error);
                if (saldoEl) saldoEl.innerText = "Gagal memuat";
                return;
            }

            let totalMasuk = 0;
            let totalKeluar = 0;
            let processedMutasi = [];

            if (mutasi) {
                mutasi.forEach(m => {
                    const nom = parseFloat(m.nominal) || 0;
                    if (m.tipe_transaksi === 'IN') totalMasuk += nom;
                    else if (m.tipe_transaksi === 'OUT') totalKeluar += nom;
                });

                let runningBalance = 0;
                processedMutasi = mutasi.map(m => {
                    const nom = parseFloat(m.nominal) || 0;
                    if (m.tipe_transaksi === 'IN') runningBalance += nom;
                    else if (m.tipe_transaksi === 'OUT') runningBalance -= nom;
                    return { ...m, saldo: runningBalance, nom_parsed: nom };
                });
            }

            // Update Saldo Aktif
            const currentBalance = totalMasuk - totalKeluar;
            const formatVal = formatRp(currentBalance);
            
            if (saldoEl) {
                const prefixSpan = saldoEl.querySelector('.currency-prefix');
                if (prefixSpan) {
                    saldoEl.innerHTML = `<span class="currency-prefix">Rp.</span> ${formatVal}`;
                } else {
                    saldoEl.innerHTML = `Rp. ${formatVal}`;
                }
            }

                        // Render Ledger Mutasi
            if (ledgerList) {
                ledgerList.innerHTML = '';
                const sorted = [...processedMutasi].reverse();

                if (sorted.length === 0) {
                    ledgerList.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1.5rem;">Belum ada mutasi kas.</div>`;
                    return;
                }

                sorted.forEach(m => {
                    const tglStr = new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':');
                    const color = m.tipe_transaksi === 'IN' ? '#10b981' : '#ef4444';

                    ledgerList.innerHTML += `
                        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px dashed rgba(0,0,0,0.08);">
                            <div style="flex:1;">
                                <div style="font-weight:700;font-size:0.8rem;">${m.keterangan || m.kategori}</div>
                                <div style="font-size:0.7rem;color:var(--text-muted);">${tglStr}</div>
                            </div>
                            <div style="text-align:right;">
                                <div style="font-weight:700;color:${color};font-size:0.85rem;">${m.tipe_transaksi === 'IN' ? '+' : '-'}${formatRp(m.nom_parsed)}</div>
                                <div style="font-size:0.7rem;font-weight:600;color:var(--text-dark);">Saldo: ${formatRp(m.saldo)}</div>
                            </div>
                        </div>`;
                });
            }
        } catch (err) {
            console.error("Error eksekusi kas:", err);
        }
    }

    // ==========================================
    // 3. MODAL & FORM REQUEST SALDO (FIXED)
    // ==========================================
    const modalRequest = document.getElementById('modal-req-saldo') || document.querySelector('.modal-overlay');
        const formRequest = document.getElementById('form-req-saldo');
        const inputNomRequest = document.getElementById('input-nominal-req');
    
        // Tangkap tombol buka modal dengan beberapa variasi penamaan umum
        const btnBukaModal = document.getElementById('btn-req-saldo') || 
                             document.querySelector('button[id*="req"]') || 
                             document.querySelector('.maroon-banner-card button');

        const btnBatalRequest = document.getElementById('btn-batal-req');

    if (btnBukaModal && modalRequest) {
        btnBukaModal.addEventListener('click', (e) => {
            e.preventDefault();
            modalRequest.classList.add('active');
        });
    }

    if (btnBatalRequest && modalRequest) {
        btnBatalRequest.addEventListener('click', () => {
            modalRequest.classList.remove('active');
            if (formRequest) formRequest.reset();
        });
    }

    if (inputNomRequest) {
        inputNomRequest.addEventListener('input', function() {
            let val = this.value.replace(/[^,\d]/g, '');
            this.value = formatRp(val);
        });
    }

    if (formRequest) {
        formRequest.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnSubmit = document.getElementById('btn-submit-req') || formRequest.querySelector('button[type="submit"]');
            if (btnSubmit) {
                btnSubmit.disabled = true;
                btnSubmit.innerText = 'Mengirim...';
            }

            const payload = {
                user_id: user.id,
                tipe_transaksi: 'IN',
                kategori: 'TOPUP',
                nominal: unformatRp(inputNomRequest.value),
                keterangan: document.getElementById('input-keterangan-req')?.value.trim() || 'Request Saldo Operasional',
                status: 'PENDING'
            };

            const { error } = await supabase.from('mutasi_kas').insert(payload);

            if (error) {
                alert('Gagal mengirim request: ' + error.message);
            } else {
                alert('Request saldo berhasil dikirim ke Admin!');
                formRequest.reset();
                if (modalRequest) modalRequest.classList.remove('active');
                loadDataKas();
            }

            if (btnSubmit) {
                btnSubmit.disabled = false;
                btnSubmit.innerText = 'Kirim Request';
            }
        });
    }

    loadDataKas();
});