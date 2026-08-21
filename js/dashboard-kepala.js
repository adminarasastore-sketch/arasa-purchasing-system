import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Validasi Sesi & Tarik Data User
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }
    const user = JSON.parse(sessionData);

    // 2. Logika Sapaan Waktu
    const jam = new Date().getHours();
    let sapaan = "Selamat Malam";
    if (jam >= 4 && jam < 11) sapaan = "Selamat Pagi";
    else if (jam >= 11 && jam < 15) sapaan = "Selamat Siang";
    else if (jam >= 15 && jam < 18) sapaan = "Selamat Sore";

    // 3. Injeksi Identitas Dinamis ke HTML
    const welcomeDiv = document.getElementById('greeting-time');
    const nameEl = document.getElementById('user-name');
    if (welcomeDiv) {
        welcomeDiv.innerText = `${sapaan}, ${user.full_name || 'Tanpa Nama'}`;
    }
    if (nameEl) {
        nameEl.innerText = `${user.divisi || '-'}`;
    }

    // ==========================================
    // 4. STATISTIK PENGAJUAN TERKINI
    // ==========================================
    const recentListEl = document.getElementById('recent-requests-list');
    
    const { data: recentRequests, error: reqError } = await supabase
        .from('purchase_requests')
        .select('nama_barang_custom, items_master(nama_barang), qty, satuan, status')
        .eq('kepala_divisi_id', user.id)
        .order('created_at', { ascending: false })
        .limit(3);

    if (reqError || !recentRequests || recentRequests.length === 0) {
        recentListEl.innerHTML = '<div class="loading-text">Tidak ada pengajuan terkini.</div>';
    } else {
        recentListEl.innerHTML = '';
        recentRequests.forEach(req => {
            const namaBarang = req.nama_barang_custom || (req.items_master ? req.items_master.nama_barang : 'Item');
            const statusColor = req.status === 'Selesai' ? '#16a34a' : (req.status === 'Diajukan' ? '#ef4444' : 'var(--primary)');
            
            const div = document.createElement('div');
            div.className = 'card-header-flex';
            div.style.borderBottom = '1px dashed rgba(92, 17, 22, 0.2)';
            div.style.padding = '8px 0';
            div.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 2px;">
                    <span style="color: var(--text-dark); font-weight: bold; text-transform: capitalize;">${namaBarang}</span>
                    <span style="font-size: 0.75rem; color: var(--text-muted);">${req.qty} ${req.satuan}</span>
                </div>
                <span class="badge-status" style="background: ${statusColor}; font-size: 0.65rem;">${req.status}</span>
            `;
            recentListEl.appendChild(div);
        });
    }

    // ==========================================
    // 5. STATISTIK TOTAL BELANJA BULAN INI
    // ==========================================
    const totalBelanjaEl = document.getElementById('total-belanja');
    
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

    const { data: totalData, error: totalError } = await supabase
        .from('purchase_requests')
        .select('purchase_details(harga_total_aktual)')
        .eq('kepala_divisi_id', user.id)
        .eq('status', 'Selesai')
        .gte('updated_at', startOfMonth)
        .lte('updated_at', endOfMonth);

    let grandTotal = 0;
    if (!totalError && totalData) {
        totalData.forEach(item => {
            if (item.purchase_details) {
                // Pake reduce biar semua pecahan nota kehitung
                grandTotal += item.purchase_details.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0);
            }
        });
    }

    if (totalBelanjaEl) {
        totalBelanjaEl.innerText = grandTotal.toLocaleString('id-ID');
    }
});