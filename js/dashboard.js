import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', () => {
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }
    const user = JSON.parse(sessionData);

    const jam = new Date().getHours();
    let sapaan = "Selamat Malam";
    if (jam >= 4 && jam < 11) sapaan = "Selamat Pagi";
    else if (jam >= 11 && jam < 15) sapaan = "Selamat Siang";
    else if (jam >= 15 && jam < 18) sapaan = "Selamat Sore";

    const welcomeDiv = document.getElementById('greeting-time');
    const nameEl = document.getElementById('user-name');
    if (welcomeDiv) welcomeDiv.innerText = `${sapaan}, ${user.full_name || 'Admin'}`;
    if (nameEl) nameEl.innerText = `[${user.role || 'Admin'}] ${user.divisi || 'Manajemen'}`;

    // ==========================================
    // SINKRONISASI SALDO KAS TIM PURCHASING
    // ==========================================
    const saldoEl = document.getElementById('saldo-purchasing');
    
    if (saldoEl) {
        async function hitungSaldoPurchasing() {
            const { data: mutasi } = await supabase
                .from('mutasi_kas')
                .select('tipe_transaksi, nominal')
                .eq('status', 'APPROVED');

            let totalMasuk = 0;
            let totalKeluar = 0;
            if (mutasi) {
                mutasi.forEach(m => {
                    const nom = parseFloat(m.nominal) || 0;
                    if (m.tipe_transaksi === 'IN') totalMasuk += nom;
                    else if (m.tipe_transaksi === 'OUT') totalKeluar += nom;
                });
            }
            const currentBalance = totalMasuk - totalKeluar;
            const formatRp = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(currentBalance);
            
            saldoEl.innerHTML = `<span class="currency-prefix">Rp.</span> ${formatRp}`;
        }
        
        hitungSaldoPurchasing();
    }

    // refactored logic: SINKRONISASI STATISTIK PENGAJUAN & TOTAL BELANJA
    async function loadDashboardStats() {
        const { count: countBaru } = await supabase.from('purchase_requests').select('*', { count: 'exact', head: true }).eq('status', 'Diajukan');
        const elDiajukan = document.getElementById('count-diajukan');
        if (elDiajukan) elDiajukan.innerText = countBaru || 0;

        const { count: countNota } = await supabase.from('purchase_requests').select('*', { count: 'exact', head: true }).eq('status', 'Dibelanjakan');
        const elDibelanjakan = document.getElementById('count-dibelanjakan');
        if (elDibelanjakan) elDibelanjakan.innerText = countNota || 0;

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const { data: dataBelanja } = await supabase
            .from('purchase_requests')
            .select('purchase_details(harga_total_aktual)')
            .eq('status', 'Selesai')
            .gte('updated_at', startOfMonth);
        
        let grandTotal = 0;
        if (dataBelanja) {
            dataBelanja.forEach(item => {
                if (item.purchase_details) {
                    // Pake reduce biar semua pecahan nota kehitung
                    grandTotal += item.purchase_details.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0);
                }
            });
        }
        const elTotal = document.getElementById('total-pengeluaran');
        if (elTotal) elTotal.innerText = new Intl.NumberFormat('id-ID').format(grandTotal);
    }

    loadDashboardStats();
});