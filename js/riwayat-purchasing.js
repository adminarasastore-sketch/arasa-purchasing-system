import { supabase, escapeHtml, withTimeout } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    const listContainer = document.getElementById('riwayat-purchasing-list');
    const filterSearch = document.getElementById('filter-search');
    const filterTime = document.getElementById('filter-time');
    const filterSort = document.getElementById('filter-sort');
    const customDateContainer = document.getElementById('custom-date-container');
    const filterStart = document.getElementById('filter-start');
    const filterEnd = document.getElementById('filter-end');
    
    let allRiwayatData = [];
    const sessionData = localStorage.getItem('arasa_session');
    
    if (!sessionData) {
        window.location.replace('/');
        return;
    }

    async function loadRiwayat() {
        try {
            const query = supabase
                .from('purchase_requests')
                .select(`
                    id, updated_at, status, qty, satuan, keterangan, nama_barang_custom,
                    items_master ( nama_barang ),
                    purchase_details ( qty_aktual, nama_vendor_custom ),
                    profiles!purchase_requests_kepala_divisi_id_fkey ( divisi )
                `)
                .in('status', ['Dibelanjakan', 'Selesai'])
                .eq('rute_belanja', 'Lapangan')
                .order('updated_at', { ascending: false });

            const { data, error } = await withTimeout(query);

            if (error) throw error;

            if (!data || data.length === 0) {
                listContainer.innerHTML = `
                    <div class="glass-card" style="text-align: center; color: var(--text-muted); padding: 3rem 1rem;">
                        <i class="ph ph-folder-open" style="font-size: 3rem; opacity: 0.5; margin-bottom: 10px; display: block;"></i>
                        Belum ada riwayat belanja yang terselesaikan.
                    </div>`;
                return;
            }

            allRiwayatData = data;
            applyFilters();
            
        } catch (err) {
            listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: red; padding: 2rem;">Gagal memuat: ${err.message}</div>`;
        }
    }

    function applyFilters() {
        let filtered = [...allRiwayatData];
        const keyword = filterSearch.value.toLowerCase().trim();
        const timeSelected = filterTime.value;
        const sortOrder = filterSort.value;
        const startDate = filterStart.value;
        const endDate = filterEnd.value;

        if (keyword) {
            filtered = filtered.filter(item => {
                const namaBarang = item.nama_barang_custom || item.items_master?.nama_barang || "";
                const pd = item.purchase_details && item.purchase_details.length > 0 ? item.purchase_details[0] : null;
                const vendor = pd && pd.nama_vendor_custom ? pd.nama_vendor_custom : "";
                const divisi = item.profiles?.divisi || "";
                
                return namaBarang.toLowerCase().includes(keyword) ||
                        vendor.toLowerCase().includes(keyword) ||
                        divisi.toLowerCase().includes(keyword);
            });
        }

        const now = new Date();
        if (timeSelected !== "Semua") {
            filtered = filtered.filter(item => {
                const itemDate = new Date(item.updated_at);
                if (timeSelected === "Hari Ini") return itemDate.toDateString() === now.toDateString();
                else if (timeSelected === "Minggu Ini") {
                    const firstDay = new Date(now.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1))); 
                    firstDay.setHours(0,0,0,0);
                    return itemDate >= firstDay;
                }
                else if (timeSelected === "Bulan Ini") return itemDate.getMonth() === new Date().getMonth() && itemDate.getFullYear() === new Date().getFullYear();
                else if (timeSelected === "Custom") {
                    if (!startDate || !endDate) return true; 
                    const s = new Date(startDate); s.setHours(0,0,0,0);
                    const e = new Date(endDate); e.setHours(23,59,59,999);
                    return itemDate >= s && itemDate <= e;
                }
                return true;
            });
        }

        filtered.sort((a, b) => {
            const dateA = new Date(a.updated_at);
            const dateB = new Date(b.updated_at);
            return sortOrder === "Terbaru" ? dateB - dateA : dateA - dateB;
        });

        renderRiwayat(filtered);
    }

    function renderRiwayat(dataToRender) {
        listContainer.innerHTML = '';
        if (dataToRender.length === 0) {
            listContainer.innerHTML = `
                <div class="glass-card" style="text-align: center; color: var(--text-muted); padding: 3rem 1rem;">
                    <i class="ph ph-magnifying-glass" style="font-size: 2rem; opacity: 0.5; margin-bottom: 10px; display: block;"></i>
                    Tidak ada data yang cocok dengan filter.
                </div>`;
            return;
        }

        dataToRender.forEach(item => {
            const namaBarang = escapeHtml(item.nama_barang_custom || item.items_master?.nama_barang || "Item Master");
            const qtyAktual = item.purchase_details ? item.purchase_details.reduce((sum, d) => sum + (parseFloat(d.qty_aktual) || 0), 0) : item.qty;
            const pd = item.purchase_details && item.purchase_details.length > 0 ? item.purchase_details[0] : null;
            const vendorName = escapeHtml(pd && pd.nama_vendor_custom ? pd.nama_vendor_custom : "Vendor Tidak Tercatat");
            const divisi = escapeHtml(item.profiles?.divisi || "Unknown Divisi");
            
            const tgl = escapeHtml(new Date(item.updated_at).toLocaleDateString('id-ID', {
                day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
            }).replace('.', ':'));
            
            let badgeBg = '#dbeafe'; let badgeColor = '#2563eb'; let badgeText = escapeHtml(item.status); let icon = 'ph-shopping-cart';
            if (item.status === 'Selesai') {
                badgeBg = '#d1fae5'; badgeColor = '#059669'; badgeText = 'Selesai (ACC)'; icon = 'ph-flag-checkered';
            } else if (item.status === 'Dibelanjakan') {
                badgeBg = '#fef3c7'; badgeColor = '#d97706'; badgeText = 'Menunggu ACC'; icon = 'ph-clock-countdown';
            }

            const cardHtml = `
                <div class="glass-card" style="padding: 1.2rem; display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">
                            <i class="ph ph-calendar"></i> ${tgl}
                        </div>
                        <div style="background: ${badgeBg}; color: ${badgeColor}; padding: 4px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; display: flex; align-items: center; gap: 4px;">
                            <i class="ph ${icon}"></i> ${badgeText}
                        </div>
                    </div>
                    
                    <div>
                        <h4 style="margin: 0 0 4px 0; color: var(--text-dark); font-size: 1.1rem; font-weight: 800; line-height: 1.2;">${namaBarang}</h4>
                        <div style="font-size: 0.8rem; color: var(--text-muted); font-weight: 700; margin-bottom: 6px;">
                            <i class="ph ph-users"></i> Pemesan: <span style="color: var(--text-main);">${divisi}</span>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.02); border: 1px dashed rgba(0,0,0,0.1); padding: 8px 12px; border-radius: 8px;">
                        <div style="display: flex; flex-direction: column; gap: 2px;">
                            <span style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600;">Toko / Vendor</span>
                            <span style="font-size: 0.9rem; font-weight: 800; color: var(--primary);"><i class="ph ph-storefront"></i> ${vendorName}</span>
                        </div>
                        <div style="text-align: right; display: flex; flex-direction: column; gap: 2px;">
                            <span style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600;">Terbeli / Target</span>
                            <span style="font-size: 0.9rem; font-weight: 800; color: var(--text-dark);">${escapeHtml(qtyAktual.toString())} <span style="font-size: 0.7rem; color: var(--text-muted);">/ ${escapeHtml(item.qty.toString())} ${escapeHtml(item.satuan)}</span></span>
                        </div>
                    </div>
                    
                    ${item.keterangan ? `<div style="font-size: 0.75rem; color: var(--text-muted); background: rgba(255,255,255,0.5); padding: 6px; border-radius: 6px; margin-top: 4px;"> ${escapeHtml(item.keterangan)}</div>` : ''}
                </div>
            `;
            listContainer.innerHTML += cardHtml;
        });
    }

    filterSearch.addEventListener('input', applyFilters);
    filterSort.addEventListener('change', applyFilters);
    
    filterTime.addEventListener('change', (e) => {
        if (e.target.value === 'Custom') {
            customDateContainer.style.display = 'flex';
        } else {
            customDateContainer.style.display = 'none';
            filterStart.value = '';
            filterEnd.value = '';
            applyFilters();
        }
    });

    filterStart.addEventListener('change', applyFilters);
    filterEnd.addEventListener('change', applyFilters);

    loadRiwayat();
});