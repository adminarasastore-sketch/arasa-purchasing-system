import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    const listContainer = document.getElementById('riwayat-list');
    const filterSearch = document.getElementById('filter-search');
    const filterStatus = document.getElementById('filter-status');
    const filterDate = document.getElementById('filter-date'); // Filter Date Picker

    let allRiwayatData = []; 

    // 1. Ambil UUID User dari Sesi
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: #ef4444; padding: 3rem 1rem;">Sesi login tidak valid. Silakan logout dan login ulang.</div>`;
        return;
    }
    const user = JSON.parse(sessionData);

    // 2. Fetch Data Riwayat Kadiv
    const { data, error } = await supabase
        .from('purchase_requests')
        .select(`
            id, created_at, status, qty, satuan, keterangan, nama_barang_custom,
            items_master ( nama_barang )
        `)
        .eq('kepala_divisi_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);

    if (error) {
        listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: red;">Gagal memuat: ${error.message}</div>`;
        return;
    }

    if (!data || data.length === 0) {
        listContainer.innerHTML = `
            <div class="glass-card" style="text-align: center; color: var(--text-muted); padding: 3rem 1rem;">
                <i class="ph ph-folder-open" style="font-size: 3rem; opacity: 0.5; margin-bottom: 10px; display: block;"></i>
                Belum ada riwayat pengajuan.
            </div>`;
        return;
    }

    allRiwayatData = data;
    renderRiwayat(allRiwayatData);

    // 3. Event Listeners untuk Filter
    filterSearch.addEventListener('input', applyFilters);
    filterStatus.addEventListener('change', applyFilters);
    filterDate.addEventListener('change', applyFilters); // Trigger saat tanggal berubah

    function applyFilters() {
        let filtered = [...allRiwayatData];
        const keyword = filterSearch.value.toLowerCase().trim();
        const statusSelected = filterStatus.value;
        const dateSelected = filterDate.value; // Format: YYYY-MM-DD

        // Filter Search
        if (keyword !== "") {
            filtered = filtered.filter(item => {
                const nama = item.nama_barang_custom || item.items_master?.nama_barang || "";
                return nama.toLowerCase().includes(keyword);
            });
        }

        // Filter Status
        if (statusSelected !== "Semua") {
            filtered = filtered.filter(item => item.status === statusSelected);
        }

        // Filter Tanggal Spesifik
        if (dateSelected !== "") {
            filtered = filtered.filter(item => {
                // Ambil YYYY-MM-DD dari created_at
                const itemDate = item.created_at.split('T')[0];
                return itemDate === dateSelected;
            });
        }

        renderRiwayat(filtered);
    }

    // 4. Fungsi Render dengan Logika Grouping per Tanggal
    function renderRiwayat(dataToRender) {
        listContainer.innerHTML = '';

        if (dataToRender.length === 0) {
            listContainer.innerHTML = `
                <div class="glass-card" style="text-align: center; color: var(--text-muted); padding: 2rem 1rem; font-size: 0.9rem;">
                    Data tidak ditemukan pada filter ini.
                </div>`;
            return;
        }

        // --- GROUPING LOGIC ---
        // Mengelompokkan array data berdasarkan string tanggal (misal: "17 Jul 2026")
        const groupedData = dataToRender.reduce((acc, item) => {
            const dateObj = new Date(item.created_at);
            const dateStr = dateObj.toLocaleDateString('id-ID', {
                day: '2-digit', month: 'short', year: 'numeric'
            });
            
            if (!acc[dateStr]) acc[dateStr] = [];
            acc[dateStr].push(item);
            return acc;
        }, {});

        // --- RENDERING LOGIC ---
        // Iterasi tiap kelompok tanggal
        for (const [dateGroup, items] of Object.entries(groupedData)) {
            
            // Render Header Tanggal
            const headerHtml = `
                <div style="margin: 1rem 0 0.2rem 0.5rem; font-size: 0.95rem; font-weight: 800; color: var(--primary); display: flex; align-items: center; gap: 6px;">
                    <i class="ph ph-calendar-blank"></i> ${dateGroup}
                </div>
            `;
            listContainer.innerHTML += headerHtml;

            // Render Card Item di bawah tanggal tersebut
            items.forEach(item => {
                const namaBarang = item.nama_barang_custom || item.items_master?.nama_barang || "Item Tidak Diketahui";
                
                // Cuma ambil Jam & Menit untuk di dalam card (Karena tanggal udah di header)
                const jamStr = new Date(item.created_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit', minute: '2-digit'
                }).replace('.', ':');

                let badgeBg = '#f1f5f9'; let badgeColor = '#475569'; let badgeText = item.status; let icon = 'ph-clock';

                if (item.status === 'Diajukan') {
                    badgeBg = '#fef3c7'; badgeColor = '#d97706'; badgeText = 'Diajukan'; icon = 'ph-hourglass-high';
                } else if (item.status === 'disetujui_admin') {
                    badgeBg = '#dbeafe'; badgeColor = '#2563eb'; badgeText = 'Disetujui Admin'; icon = 'ph-check-circle';
                } else if (item.status === 'Dibelanjakan') {
                    badgeBg = '#fce7f3'; badgeColor = '#db2777'; badgeText = 'Dibelanjakan'; icon = 'ph-shopping-cart';
                } else if (item.status === 'Selesai') {
                    badgeBg = '#d1fae5'; badgeColor = '#059669'; badgeText = 'Selesai'; icon = 'ph-flag-checkered';
                }

                const cardHtml = `
                    <div class="glass-card" style="padding: 1.2rem; display: flex; flex-direction: column; gap: 8px; margin-bottom: 0.5rem;">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                            <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;"><i class="ph ph-clock"></i> ${jamStr} WIB</span>
                            <div style="background: ${badgeBg}; color: ${badgeColor}; padding: 4px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: flex; align-items: center; gap: 4px;">
                                <i class="ph ${icon}"></i> ${badgeText}
                            </div>
                        </div>
                        
                        <div>
                            <h4 style="margin: 0 0 4px 0; color: var(--text-dark); font-size: 1.1rem; font-weight: 800;">${namaBarang}</h4>
                            <div style="display: inline-block; background: rgba(0,0,0,0.05); color: var(--text-main); padding: 2px 8px; border-radius: 6px; font-size: 0.8rem; font-weight: 700;">
                                ${item.qty} ${item.satuan}
                            </div>
                        </div>
                        
                        ${item.keterangan ? `<div style="font-size: 0.75rem; color: var(--text-muted); background: rgba(255,255,255,0.5); padding: 6px; border-radius: 6px; border: 1px dashed var(--glass-border); margin-top: 4px;">📝 ${item.keterangan}</div>` : ''}
                    </div>
                `;
                listContainer.innerHTML += cardHtml;
            });
        }
    }
});