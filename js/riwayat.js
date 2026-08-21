import { supabase, escapeHtml, withTimeout } from './supabase-client.js';

let rawData = [];

document.addEventListener('DOMContentLoaded', async () => {
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }

    const loadingState = document.getElementById('loading-state');

    try {
        const query = supabase
            .from('purchase_requests')
            .select(`
                id, qty, satuan, status, nama_barang_custom, created_at, updated_at, rute_belanja, vendor_estimasi,
                profiles!purchase_requests_kepala_divisi_id_fkey (full_name, divisi),
                purchase_details (harga_satuan_aktual, harga_total_aktual, nama_vendor_custom)
            `)
            .order('updated_at', { ascending: false })
            .limit(800);

        const { data, error } = await withTimeout(query);
        if (error) throw error;
        
        rawData = data || [];
        loadingState.style.display = 'none';
        
        document.getElementById('filter-section').style.display = 'block';
        document.getElementById('stat-container').style.display = 'grid';
        document.getElementById('tab-nav').style.display = 'flex';
        document.getElementById('tab-umum').classList.add('active');

        setupFilters();
        applyFilters();

    } catch (err) {
        loadingState.innerHTML = `<div style="color: red; padding: 2rem;">Gagal memuat: ${err.message}</div>`;
    }

    function setupFilters() {
        const searchInput = document.getElementById('filter-search');
        const dateFilter = document.getElementById('filter-date');
        const customDateContainer = document.getElementById('filter-custom-date');
        const startDate = document.getElementById('date-start');
        const endDate = document.getElementById('date-end');

        const triggerRender = () => applyFilters();
        searchInput.addEventListener('input', triggerRender);
        
        dateFilter.addEventListener('change', (e) => {
            customDateContainer.style.display = (e.target.value === 'custom') ? 'flex' : 'none';
            triggerRender();
        });
        
        startDate.addEventListener('change', triggerRender);
        endDate.addEventListener('change', triggerRender);
    }

    function applyFilters() {
        const searchText = document.getElementById('filter-search').value.toLowerCase();
        const dateType = document.getElementById('filter-date').value;
        const startDateStr = document.getElementById('date-start').value;
        const endDateStr = document.getElementById('date-end').value;

        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfWeek = new Date(startOfDay);
        startOfWeek.setDate(startOfWeek.getDate() - 7);
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const filtered = rawData.filter(item => {
            const nama = (item.nama_barang_custom || '').toLowerCase();
            const divisi = (item.profiles?.divisi || '').toLowerCase();
            const vendorDet = (item.purchase_details?.[0]?.nama_vendor_custom || '').toLowerCase();
            const vendorEst = (item.vendor_estimasi || '').toLowerCase();
            
            const matchText = !searchText || 
                              nama.includes(searchText) || 
                              divisi.includes(searchText) || 
                              vendorDet.includes(searchText) || 
                              vendorEst.includes(searchText);

            if (!matchText) return false;

            const itemDate = new Date(item.updated_at);
            
            switch (dateType) {
                case 'hari_ini': return itemDate >= startOfDay;
                case 'minggu_ini': return itemDate >= startOfWeek;
                case 'bulan_ini': return itemDate >= startOfMonth;
                case 'custom':
                    if (startDateStr && endDateStr) {
                        const startLimit = new Date(startDateStr); startLimit.setHours(0,0,0,0);
                        const endLimit = new Date(endDateStr); endLimit.setHours(23,59,59,999);
                        return itemDate >= startLimit && itemDate <= endLimit;
                    }
                    return true;
                default: return true; 
            }
        });

        renderUI(filtered);
    }

    const formatRp = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(angka);
    const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    function renderUI(data) {
        let totBelanja = 0;
        let countSelesai = 0;
        let countProses = 0;

        const tabUmum = document.getElementById('tab-umum');
        const tabDivisi = document.getElementById('tab-divisi');
        const tabHpp = document.getElementById('tab-hpp');

        tabUmum.innerHTML = ''; tabDivisi.innerHTML = ''; tabHpp.innerHTML = '';

        if (data.length === 0) {
            const emptyMsg = `<div class="glass-card" style="text-align:center; color: var(--text-muted);">Tidak ada data yang sesuai dengan filter.</div>`;
            tabUmum.innerHTML = emptyMsg; tabDivisi.innerHTML = emptyMsg; tabHpp.innerHTML = emptyMsg;
            document.getElementById('stat-total').innerText = 'Rp 0';
            document.getElementById('stat-count-selesai').innerText = '0';
            document.getElementById('stat-count-proses').innerText = '0';
            return;
        }

        const rekapDivisi = {};
        const trenHarga = {};

        data.forEach(item => {
            const det = (item.purchase_details && item.purchase_details.length > 0) ? item.purchase_details[0] : null;
            const hargaTotal = item.purchase_details ? item.purchase_details.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0) : 0;
            const hargaSatuan = det ? (parseFloat(det.harga_satuan_aktual) || 0) : 0;
            
            if (item.status === 'Selesai') { countSelesai++; totBelanja += hargaTotal; } 
            else { countProses++; }

            // Refactor: Menggunakan escapeHtml untuk memblokir script injection
            const namaBarang = escapeHtml(item.nama_barang_custom || 'Item');
            const namaDivisi = escapeHtml(item.profiles?.divisi || 'Tanpa Divisi');
            const vendorTampil = escapeHtml(det ? det.nama_vendor_custom : (item.vendor_estimasi || '-'));
            const tglTransaksi = escapeHtml(formatDate(item.updated_at));
            
            const hargaTeks = det ? `<strong style="color: var(--success);">${formatRp(hargaTotal)}</strong>` : `<span style="color: #f59e0b;">Gantung</span>`;
            const rute = item.rute_belanja === 'online' ? '<i class="ph ph-shopping-bag"></i> Online' : '<i class="ph ph-scooter"></i> Lapangan';
            let statusWarna = item.status === 'Selesai' ? '#10b981' : (item.status === 'Dibelanjakan' ? '#3b82f6' : '#f59e0b');

            tabUmum.innerHTML += `
                <div class="glass-card">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <h3 style="margin: 0; font-size: 1.1rem; text-transform: capitalize;">${namaBarang}</h3>
                        <div style="font-size: 0.75rem; color: white; background: ${statusWarna}; padding: 2px 8px; border-radius: 99px; font-weight: bold;">${item.status}</div>
                    </div>
                    <div style="font-size: 0.8rem; color: var(--text-muted); display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
                        <div>
                            <div><i class="ph ph-buildings"></i> ${namaDivisi}</div>
                            <div style="margin-top: 3px;"><i class="ph ph-storefront"></i> ${vendorTampil}</div>
                        </div>
                        <div style="text-align: right;">
                            <div style="font-size: 0.7rem; color: var(--text-muted);">${escapeHtml(item.qty.toString())} ${escapeHtml(item.satuan)} | ${rute}</div>
                            <div style="margin-top: 2px;">${hargaTeks}</div>
                        </div>
                    </div>
                </div>
            `;

            if (item.status === 'Selesai') {
                if (!rekapDivisi[namaDivisi]) rekapDivisi[namaDivisi] = { total: 0, rincian: [] };
                rekapDivisi[namaDivisi].total += hargaTotal;
                rekapDivisi[namaDivisi].rincian.push({ tgl: tglTransaksi, barang: namaBarang, vendor: vendorTampil, harga: hargaTotal });
            }

            if (item.status === 'Selesai' && det) {
                const namaLcase = namaBarang.toLowerCase();
                if (!trenHarga[namaLcase]) trenHarga[namaLcase] = { namaOri: namaBarang, satuan: item.satuan, rincian: [] };
                trenHarga[namaLcase].rincian.push({ tgl: tglTransaksi, vendor: vendorTampil, harga: hargaSatuan });
            }
        });

        document.getElementById('stat-total').innerText = formatRp(totBelanja);
        document.getElementById('stat-count-selesai').innerText = countSelesai;
        document.getElementById('stat-count-proses').innerText = countProses;

        if (Object.keys(rekapDivisi).length === 0) {
            tabDivisi.innerHTML = `<div class="glass-card" style="text-align:center; color: var(--text-muted);">Tidak ada transaksi selesai pada periode ini.</div>`;
        } else {
            Object.entries(rekapDivisi).sort((a,b) => b[1].total - a[1].total).forEach(([divisi, dataInfo]) => {
                const rincianHtml = dataInfo.rincian.map(r => `
                    <div style="display: flex; justify-content: space-between; font-size: 0.75rem; border-bottom: 1px dashed rgba(0,0,0,0.1); padding: 6px 0;">
                        <div>
                            <span style="color: var(--text-dark); font-weight: bold; text-transform: capitalize;">${escapeHtml(r.barang)}</span><br>
                            <span style="color: var(--text-muted); font-size: 0.7rem;">${escapeHtml(r.tgl)} - ${escapeHtml(r.vendor)}</span>
                        </div>
                        <strong style="color: var(--text-dark); display: flex; align-items: center;">${formatRp(r.harga)}</strong>
                    </div>
                `).join('');
                
                tabDivisi.innerHTML += `
                    <div class="glass-card">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-dark);"><i class="ph ph-buildings" style="color: var(--primary);"></i> ${escapeHtml(divisi)}</h3>
                            <strong style="color: var(--primary); font-size: 1.1rem;">${formatRp(dataInfo.total)}</strong>
                        </div>
                        <div class="toggle-details" onclick="this.nextElementSibling.classList.toggle('open')">
                            <i class="ph ph-caret-down"></i> Lihat Histori Belanja
                        </div>
                        <div class="details-list">${rincianHtml}</div>
                    </div>
                `;
            });
        }

        if (Object.keys(trenHarga).length === 0) {
            tabHpp.innerHTML = `<div class="glass-card" style="text-align:center; color: var(--text-muted);">Tidak ada histori HPP pada periode ini.</div>`;
        } else {
            Object.values(trenHarga).forEach(dataInfo => {
                const rincianHtml = dataInfo.rincian.map(r => `
                    <div style="display: flex; justify-content: space-between; font-size: 0.75rem; border-bottom: 1px dashed rgba(0,0,0,0.1); padding: 6px 0;">
                        <span style="color: var(--text-muted);">${escapeHtml(r.tgl)} - ${escapeHtml(r.vendor)}</span>
                        <strong style="color: var(--text-dark);">${formatRp(r.harga)}</strong>
                    </div>
                `).join('');
                
                tabHpp.innerHTML += `
                    <div class="glass-card">
                        <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-dark); text-transform: capitalize;">
                            ${escapeHtml(dataInfo.namaOri)} <span style="font-size: 0.75rem; font-weight: normal; color: var(--text-muted);">/ ${escapeHtml(dataInfo.satuan)}</span>
                        </div>
                        <div class="toggle-details" onclick="this.nextElementSibling.classList.toggle('open')">
                            <i class="ph ph-chart-line-up"></i> Lihat Riwayat Harga Aktual
                        </div>
                        <div class="details-list">${rincianHtml}</div>
                    </div>
                `;
            });
        }
    }
});