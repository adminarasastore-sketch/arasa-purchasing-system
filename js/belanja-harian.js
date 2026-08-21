import { supabase, escapeHtml, withTimeout } from './supabase-client.js';

let rawData = []; 

document.addEventListener('DOMContentLoaded', async () => {
    const headerTanggal = document.getElementById('header-tanggal');
    if (headerTanggal) {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        headerTanggal.innerText = `Daftar pantauan hari ${now.toLocaleDateString('id-ID', options)}`;
    }

    const listContainer = document.getElementById('belanja-list');
    const searchInput = document.getElementById('search-harian');
    const sessionData = localStorage.getItem('arasa_session');

    if (!sessionData) {
        window.location.replace('/');
        return;
    }

    try {
        // Refactor: Menggunakan withTimeout 8 detik
        const query = supabase
            .from('purchase_requests')
            .select(`
                id, qty, satuan, status, nama_barang_custom, vendor_estimasi, updated_at,
                items_master(nama_barang)
            `)
            .in('status', ['disetujui_admin', 'Dibelanjakan'])
            .order('updated_at', { ascending: false });

        const { data: belanjaan, error } = await withTimeout(query);

        if (error) throw error;
        
        rawData = belanjaan || [];
        if (searchInput) searchInput.style.display = 'block';
        renderUI(rawData);

    } catch (err) {
        listContainer.innerHTML = `<div style="color: red; text-align: center; padding: 2rem; font-weight: 700;">Gagal memuat radar: ${err.message}</div>`;
    }

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const keyword = e.target.value.toLowerCase();
            const filtered = rawData.filter(item => {
                const nama = (item.nama_barang_custom || (item.items_master ? item.items_master.nama_barang : '')).toLowerCase();
                const vendor = (item.vendor_estimasi || '').toLowerCase();
                return nama.includes(keyword) || vendor.includes(keyword);
            });
            renderUI(filtered);
        });
    }

    function renderUI(data) {
        listContainer.innerHTML = '';
        if (data.length === 0) {
            listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: var(--text-muted); font-weight: 600; padding: 3rem 1rem;">Sudah aman Kok, Tenang aja !</div>`;
            return;
        }

        data.forEach(item => {
            const namaBarang = escapeHtml(item.nama_barang_custom || (item.items_master ? item.items_master.nama_barang : `Item #${item.id}`));
            const vendor = escapeHtml(item.vendor_estimasi || 'Belum ditentukan');
            
            let badgeHtml = '';
            if (item.status === 'disetujui_admin') {
                badgeHtml = `<span style="font-size: 0.65rem; background: #fef3c7; color: #d97706; padding: 4px 8px; border-radius: 6px; font-weight: bold; display: inline-flex; align-items: center; gap: 4px; box-shadow: 0 2px 4px rgba(245,158,11,0.1);"><i class="ph ph-hourglass-high"></i> Belum Dibeli</span>`;
            } else if (item.status === 'Dibelanjakan') {
                badgeHtml = `<span style="font-size: 0.65rem; background: #dcfce7; color: #16a34a; padding: 4px 8px; border-radius: 6px; font-weight: bold; display: inline-flex; align-items: center; gap: 4px; box-shadow: 0 2px 4px rgba(16,185,129,0.1);"><i class="ph ph-check-circle"></i> Selesai (Tunggu Nota)</span>`;
            }

            const cardHtml = `
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
                        <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-dark); text-transform: capitalize; padding-right: 10px;">${namaBarang}</h3>
                        ${badgeHtml}
                    </div>
                    
                    <div style="color: var(--primary); font-weight: 800; font-size: 0.95rem; margin-bottom: 0.5rem;">
                        ${escapeHtml(item.qty.toString())} ${escapeHtml(item.satuan)}
                    </div>
                    
                    <div style="font-size: 0.8rem; color: var(--text-muted); display: flex; align-items: center; gap: 6px;">
                        <i class="ph ph-storefront"></i> Toko: <strong>${vendor}</strong>
                    </div>
                </div>
            `;
            listContainer.innerHTML += cardHtml;
        });
    }
});