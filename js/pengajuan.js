import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    
    const listContainer = document.getElementById('pengajuan-list');
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }

    const { data: conversions } = await supabase.from('unit_conversions').select('*');
    const kamusKonversi = conversions || [];

    // Tarik daftar vendor untuk Combobox
    let vendorList = [];
    const { data: vData } = await supabase.from('vendor_history').select('nama_vendor');
    if (vData) vendorList = vData.map(v => v.nama_vendor);

    // FIX ERROR: Panggil FK spesifik kepala_divisi_id
    const { data: requests, error } = await supabase
        .from('purchase_requests')
        .select(`
            id, item_id, qty, satuan, nama_barang_custom, created_at,
            items_master(nama_barang),
            profiles!purchase_requests_kepala_divisi_id_fkey (full_name, divisi)
        `)
        .eq('status', 'Diajukan')
        .order('created_at', { ascending: true });

    if (error) {
        listContainer.innerHTML = `<div style="color: red; text-align: center;">Gagal memuat data: ${error.message}</div>`;
        return;
    }

    if (!requests || requests.length === 0) {
        listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: var(--text-muted); font-weight: 600; padding: 2rem 1rem;">🎉 Tidak ada pengajuan baru.</div>`;
        return;
    }

    const groupedData = {};
    requests.forEach(req => {
        const nama = req.nama_barang_custom || (req.items_master ? req.items_master.nama_barang : 'Item Tidak Diketahui');
        let satuanAsli = (req.satuan || '').trim().toLowerCase();
        let qtyAsli = parseFloat(req.qty) || 0;
        let satuanFinal = satuanAsli;
        let qtyFinal = qtyAsli;

        const rule = kamusKonversi.find(c => 
            c.satuan_asal.toLowerCase() === satuanAsli && 
            (c.item_id === req.item_id || c.item_id === null)
        );

        if (rule) {
            satuanFinal = rule.satuan_tujuan.toLowerCase();
            qtyFinal = qtyAsli * parseFloat(rule.multiplier);
        }

        const key = `${nama}_${satuanFinal}`;
        if (!groupedData[key]) {
            groupedData[key] = {
                nama_barang: nama,
                satuan: satuanFinal,
                total_qty: 0,
                request_ids: [],
                details: []
            };
        }

        groupedData[key].total_qty += qtyFinal;
        groupedData[key].request_ids.push(req.id);
        
        groupedData[key].details.push({
            pengaju: req.profiles ? req.profiles.full_name : 'Unknown',
            divisi: req.profiles ? req.profiles.divisi : 'Unknown',
            qty_asli: qtyAsli,
            satuan_asli: satuanAsli,
            qty_konversi: qtyFinal,
            satuan_konversi: satuanFinal
        });
    });

    listContainer.innerHTML = '';
    
    Object.values(groupedData).forEach((group, index) => {
        const detailsHtml = group.details.map(d => {
            const konversiText = (d.satuan_asli !== d.satuan_konversi) 
                ? `<br><span style="font-size: 0.65rem; color: #10b981;">(Dikonversi dari ${d.qty_asli} ${d.satuan_asli})</span>` 
                : '';
            return `
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; border-bottom: 1px dashed rgba(0,0,0,0.1); padding: 6px 0;">
                <div>
                    <span style="font-weight: bold; color: var(--text-dark);"><i class="ph ph-buildings"></i> ${d.divisi}</span><br>
                    <span style="color: var(--text-muted);">${d.pengaju}</span>
                    ${konversiText}
                </div>
                <strong style="color: var(--primary); text-align: right;">${d.qty_konversi} ${d.satuan_konversi}</strong>
            </div>
            `;
        }).join('');

        const cardHtml = `
            <div class="glass-card" style="position: relative;">
                <div class="badge-qty">${group.total_qty} ${group.satuan}</div>
                
                <h3 style="margin: 0 0 0.25rem 0; font-size: 1.3rem; color: var(--text-dark); padding-right: 70px; text-transform: capitalize;">
                    ${group.nama_barang}
                </h3>
                
                <div class="toggle-details" onclick="this.nextElementSibling.classList.toggle('open')">
                    <i class="ph ph-caret-down"></i> Lihat Rincian (${group.details.length} Pesanan)
                </div>
                
                <div class="details-list">
                    ${detailsHtml}
                </div>

                <div style="margin-top: 1rem; margin-bottom: 1rem; position: relative;">
                    <label class="form-label">Vendor / Toko Tujuan</label>
                    <div style="position: relative;">
                        <input type="text" id="vendor-${index}" class="glass-input vendor-autocomplete" data-dropdown="dropdown-vendor-${index}" placeholder="Ketik atau pilih vendor..." required autocomplete="off" style="padding-right: 2.5rem;">
                        <i class="ph ph-caret-down" style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none;"></i>
                    </div>
                    <div id="dropdown-vendor-${index}" class="autocomplete-list"></div>
                </div>

                <button onclick="window.bukaModalAcc('${group.nama_barang}', '${group.request_ids.join(',')}', 'vendor-${index}')" class="glass-btn accent" style="width: 100%; justify-content: center;">
                    <i class="ph ph-check-circle" style="font-size: 1.2rem;"></i> Setujui
                </button>
            </div>
        `;
        listContainer.innerHTML += cardHtml;
    });

    // ==========================================
    // LOGIKA AUTOCOMPLETE VENDOR COMBOBOX
    // ==========================================
    document.querySelectorAll('.vendor-autocomplete').forEach(input => {
        const renderDropdown = (keyword) => {
            const dropdownId = input.getAttribute('data-dropdown');
            const dropdown = document.getElementById(dropdownId);
            dropdown.innerHTML = '';
            
            const filtered = vendorList.filter(v => v.toLowerCase().includes(keyword.toLowerCase()));
            
            if (filtered.length === 0) {
                dropdown.style.display = 'none';
                return;
            }

            filtered.forEach(v => {
                const div = document.createElement('div');
                div.className = 'autocomplete-item';
                div.innerText = v;
                div.addEventListener('click', () => {
                    input.value = v;
                    dropdown.style.display = 'none';
                });
                dropdown.appendChild(div);
            });
            dropdown.style.display = 'block';
        };

        input.addEventListener('focus', () => renderDropdown(input.value.trim()));
        input.addEventListener('input', (e) => renderDropdown(e.target.value.trim()));
    });

    document.addEventListener('click', (e) => {
        document.querySelectorAll('.autocomplete-list').forEach(dd => {
            if (!e.target.closest('.vendor-autocomplete') && !e.target.closest('.autocomplete-list')) {
                dd.style.display = 'none';
            }
        });
    });
});

// ==========================================
// LOGIKA MODAL & PERCABANGAN RUTE (DB BARU)
// ==========================================
window.currentAccData = { nama: '', ids: [], vendor: '' };

window.bukaModalAcc = (namaBarang, idsString, inputId) => {
    const vendorInput = document.getElementById(inputId).value.trim();
    if (!vendorInput) {
        alert('Tentukan nama Vendor / Toko terlebih dahulu!');
        document.getElementById(inputId).focus();
        return;
    }

    window.currentAccData = {
        nama: namaBarang,
        ids: idsString.split(',').map(id => parseInt(id)),
        vendor: vendorInput
    };

    document.getElementById('modal-item-name').innerText = namaBarang;
    document.getElementById('modal-acc').classList.add('active');
};

// RUTE 1: LAPANGAN (Tim Purchasing)
window.kirimPurchasing = async () => {
    await eksekusiUpdate('disetujui_admin', 'Lapangan', 'Berhasil! Tugas telah dilempar ke antrean Purchasing.');
};

// RUTE 2: ONLINE (Eksekusi Admin)
window.belanjaOnline = async () => {
    await eksekusiUpdate('Dibelanjakan', 'Online', 'Berhasil! Status diset menjadi Dibelanjakan (Online).');
};

async function eksekusiUpdate(targetStatus, rute, successMessage) {
    document.getElementById('modal-acc').classList.remove('active');
    
    const sessionData = localStorage.getItem('arasa_session');
    const user = JSON.parse(sessionData);

    const { error } = await supabase
        .from('purchase_requests')
        .update({ 
            status: targetStatus, 
            vendor_estimasi: window.currentAccData.vendor,
            rute_belanja: rute,
            admin_id: user.id
        })
        .in('id', window.currentAccData.ids);

    if (error) {
        alert('Gagal memproses: ' + error.message);
    } else {
        alert(successMessage);
        window.location.reload();
    }
}