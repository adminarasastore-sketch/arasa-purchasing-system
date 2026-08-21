import { supabase, kirimNotifikasi } from './supabase-client.js';

const formatRupiah = (angka) => {
    let number_string = angka.toString().replace(/[^,\d]/g, ''),
        split = number_string.split(','),
        sisa = split[0].length % 3,
        rupiah = split[0].substr(0, sisa),
        ribuan = split[0].substr(sisa).match(/\d{3}/gi);
    if (ribuan) {
        let separator = sisa ? '.' : '';
        rupiah += separator + ribuan.join('.');
    }
    return rupiah || '0';
};

const unformatRupiah = (angka) => parseFloat(angka.toString().replace(/\./g, '')) || 0;

document.addEventListener('DOMContentLoaded', async () => {
    const listContainer = document.getElementById('tugas-belanja-list');
    
    const modal = document.getElementById('modal-belanja');
    const modalTitle = document.getElementById('modal-title');
    const modalTargetQty = document.getElementById('modal-target-qty');
    const modalVendor = document.getElementById('modal-vendor');
    const modalQty = document.getElementById('modal-qty');
    const modalGroupId = document.getElementById('modal-group-id');
    const modalHargaSatuan = document.getElementById('modal-harga-satuan');
    const modalHargaTotal = document.getElementById('modal-harga-total');
    
    const btnBatal = document.getElementById('btn-modal-batal');
    const btnSimpan = document.getElementById('btn-modal-simpan');
    let allGroups = {};

    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        window.location.replace('/');
        return;
    }
    const user = JSON.parse(sessionData);

    function toTitleCase(str) {
        return str.replace(/\w\S*/g, function(txt) {
            return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
        });
    }

    modalHargaSatuan.addEventListener('input', function() {
        this.value = formatRupiah(this.value);
        const qty = parseFloat(modalQty.value) || 1;
        const sat = unformatRupiah(this.value);
        modalHargaTotal.value = formatRupiah(Math.round(qty * sat));
    });

    modalQty.addEventListener('input', function() {
        const qty = parseFloat(this.value) || 1;
        const sat = unformatRupiah(modalHargaSatuan.value);
        modalHargaTotal.value = formatRupiah(Math.round(qty * sat));
    });

    modalHargaTotal.addEventListener('input', function() {
        this.value = formatRupiah(this.value);
        const qty = parseFloat(modalQty.value) || 1;
        const tot = unformatRupiah(this.value);
        modalHargaSatuan.value = formatRupiah(Math.round(tot / qty));
    });

    async function loadBelanjaan() {
        listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: var(--text-muted); padding: 3rem 1rem;">Memuat data...</div>`;
        
        const { data, error } = await supabase
            .from('purchase_requests')
            .select('*, items_master(nama_barang), profiles!purchase_requests_kepala_divisi_id_fkey(divisi)')
            .eq('status', 'disetujui_admin')
            .eq('rute_belanja', 'Lapangan')
            .order('created_at', { ascending: true });

        if (error) {
            listContainer.innerHTML = `<div style="color: red; padding: 1rem; text-align: center;">Gagal memuat: ${error.message}</div>`;
            return;
        }

        if (!data || data.length === 0) {
            listContainer.innerHTML = `
                <div class="glass-card" style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
                    <i class="ph ph-confetti" style="font-size: 3rem; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
                    Tidak ada tugas belanja lapangan. Anda bisa istirahat!
                </div>`;
            return;
        }

        renderTerkelompok(data);
    }

    function renderTerkelompok(data) {
        listContainer.innerHTML = '';
        allGroups = {};
        let groupCounter = 0;

        const vendorGroups = data.reduce((acc, item) => {
            let vendorName = item.vendor_estimasi ? item.vendor_estimasi.trim() : 'Vendor Belum Ditentukan';
            vendorName = toTitleCase(vendorName);
            if (!acc[vendorName]) acc[vendorName] = [];
            acc[vendorName].push(item);
            return acc;
        }, {});

        for (const [vendor, vendorItems] of Object.entries(vendorGroups)) {
            listContainer.innerHTML += `<div class="vendor-header"><i class="ph ph-storefront"></i> ${vendor}</div>`;

            const itemGroups = vendorItems.reduce((acc, item) => {
                const nama = item.nama_barang_custom || (item.items_master ? item.items_master.nama_barang : `Item #${item.item_id}`);
                if (!acc[nama]) acc[nama] = [];
                acc[nama].push(item);
                return acc;
            }, {});

            for (const [namaBarang, requests] of Object.entries(itemGroups)) {
                groupCounter++;
                allGroups[groupCounter] = requests;
                
                const totalQty = requests.reduce((sum, req) => sum + parseFloat(req.qty), 0);
                const satuan = requests[0].satuan;

                let detailHtml = '';
                requests.forEach(req => {
                    const divisi = req.profiles && req.profiles.divisi ? req.profiles.divisi : 'Divisi Unknown';
                    detailHtml += `
                        <div class="card-header-flex" style="border-bottom: 1px dashed rgba(92,17,22,0.1); padding: 4px 0;">
                            <span style="font-weight: 700; color: var(--text-dark);">${divisi}</span>
                            <span style="font-size: 0.8rem; color: var(--primary); font-weight: bold;">${req.qty} ${req.satuan}</span>
                        </div>
                        ${req.keterangan ? `<div class="card-meta-info" style="margin-top: 4px; padding-left: 8px; border-left: 2px solid var(--accent);">${req.keterangan}</div>` : ''}
                    `;
                });

                const cardHtml = `
                    <div class="glass-card shopping-item">
                        <div class="accordion-header card-header-flex" style="gap: 1rem;">
                            <div style="flex: 1;">
                                <h4 class="card-item-title flex-center" style="justify-content: flex-start; gap: 6px;">
                                    ${namaBarang} <i class="ph ph-caret-down caret-icon text-muted"></i>
                                </h4>
                                <div class="badge-rute lapangan" style="display: inline-block; margin-top: 4px;">
                                    Total: ${totalQty} ${satuan}
                                </div>
                            </div>
                            <button class="glass-btn accent btn-done" data-group-id="${groupCounter}" data-nama="${namaBarang}" data-total="${totalQty}" data-satuan="${satuan}" data-vendor="${vendor}" style="padding: 6px 12px; width: max-content; flex: none;">
                                <i class="ph ph-check-circle"></i> Selesai
                            </button>
                        </div>
                        
                        <div class="accordion-body details-list">
                            <div class="stat-label-muted" style="margin-bottom: 6px;">Rincian Pemesan:</div>
                            ${detailHtml}
                        </div>
                    </div>
                `;
                listContainer.innerHTML += cardHtml;
            }
        }
        attachEventListeners();
    }

    function attachEventListeners() {
        document.querySelectorAll('.accordion-header').forEach(header => {
            header.addEventListener('click', (e) => {
                if(e.target.closest('.btn-done')) return;
                const body = header.nextElementSibling;
                const icon = header.querySelector('.caret-icon');
                body.classList.toggle('open');
                icon.classList.toggle('open');
            });
        });

        document.querySelectorAll('.btn-done').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const target = e.currentTarget;
                modalGroupId.value = target.getAttribute('data-group-id');
                modalTitle.innerText = target.getAttribute('data-nama');
                modalTargetQty.innerText = `${target.getAttribute('data-total')} ${target.getAttribute('data-satuan')}`;
                
                let valVendor = target.getAttribute('data-vendor');
                modalVendor.value = valVendor === 'Vendor Belum Ditentukan' ? '' : valVendor;
                modalQty.value = target.getAttribute('data-total');
                modalHargaSatuan.value = '';
                modalHargaTotal.value = '';

                modal.style.display = 'flex';
            });
        });
    }

    btnBatal.addEventListener('click', () => { modal.style.display = 'none'; });

    btnSimpan.addEventListener('click', async () => {
        const groupId = modalGroupId.value;
        const requests = allGroups[groupId];
        const targetQtyText = modalTargetQty.innerText.split(' ')[0];
        const totalTargetQty = parseFloat(targetQtyText);
        
        let aktualQty = parseFloat(modalQty.value);
        const aktualVendor = toTitleCase(modalVendor.value.trim());
        const hrgSatuan = unformatRupiah(modalHargaSatuan.value);

        if (!aktualQty || aktualQty <= 0) { alert("Qty aktual tidak boleh 0 atau kosong."); return; }
        if (!aktualVendor) { alert("Nama vendor harus diisi."); return; }
        if (!hrgSatuan || hrgSatuan <= 0) { alert("Harga Satuan harus diisi."); return; }
        if (aktualQty > totalTargetQty) { alert("Qty aktual tidak boleh melebihi permintaan awal."); return; }

        btnSimpan.disabled = true;
        btnSimpan.innerText = "Membagikan...";

        const { data: verifyRole } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        if (!verifyRole || verifyRole.role !== 'purchasing') { 
            alert('Akses Ditolak: Akun Anda tidak memiliki izin operasi Tim Purchasing!'); 
            btnSimpan.disabled = false;
            btnSimpan.innerText = "Simpan";
            return; 
        }

        let sisaAktual = aktualQty;
        let firstInsertedDetailId = null;

        for (let i = 0; i < requests.length; i++) {
            const req = requests[i];
            const targetReq = parseFloat(req.qty);
            if (sisaAktual <= 0) break;

            if (sisaAktual >= targetReq) {
                const hrgTotalRow = targetReq * hrgSatuan;
                
                // insert detail dulu buat dapetin ID referensi
                const { data: detData } = await supabase.from('purchase_details').insert({
                    request_id: req.id, purchasing_id: user.id, nama_vendor_custom: aktualVendor, 
                    qty_aktual: targetReq, harga_satuan_aktual: hrgSatuan, harga_total_aktual: hrgTotalRow
                }).select('id');
                
                if (detData && !firstInsertedDetailId) firstInsertedDetailId = detData[0].id;
                
                // Update status ditaruh terakhir biar atomik
                await supabase.from('purchase_requests').update({ status: 'Dibelanjakan' }).eq('id', req.id);
                sisaAktual -= targetReq;
            } else if (sisaAktual > 0) {
                const sisaGantung = targetReq - sisaAktual;
                const hrgTotalRow = sisaAktual * hrgSatuan;
                
                const payloadSplit = {
                    kepala_divisi_id: req.kepala_divisi_id, admin_id: req.admin_id, item_id: req.item_id,
                    nama_barang_custom: req.nama_barang_custom, satuan: req.satuan,
                    keterangan: req.keterangan ? req.keterangan + " (Split Distribusi)" : "(Split Distribusi)",
                    qty: sisaAktual, status: 'Dibelanjakan', rute_belanja: 'Lapangan',
                    vendor_estimasi: req.vendor_estimasi, parent_request_id: req.id
                };
                
                const { data: inserted } = await supabase.from('purchase_requests').insert(payloadSplit).select();
                
                if (inserted && inserted.length > 0) {
                    const newReqId = inserted[0].id;
                    const { data: detSplit } = await supabase.from('purchase_details').insert({
                        request_id: newReqId, purchasing_id: user.id, nama_vendor_custom: aktualVendor, 
                        qty_aktual: sisaAktual, harga_satuan_aktual: hrgSatuan, harga_total_aktual: hrgTotalRow
                    }).select('id');
                    
                    if (detSplit && !firstInsertedDetailId) firstInsertedDetailId = detSplit[0].id;
                    
                    await supabase.from('purchase_requests').update({ qty: sisaGantung }).eq('id', req.id);
                }
                sisaAktual = 0;
            }
        }
        
        // Simpan vendor baru ke histori otomatis
        await supabase.from('vendor_history').upsert({ nama_vendor: aktualVendor }, { onConflict: 'nama_vendor' });
        
        const totalBelanjaBarusan = aktualQty * hrgSatuan;
        const namaBarangMutasi = modalTitle.innerText;
        
        // Injeksi referensi_id ke kas
        const payloadMutasi = {
            user_id: user.id,
            tipe_transaksi: 'OUT',
            kategori: 'BELANJA',
            nominal: totalBelanjaBarusan,
            keterangan: `Belanja: ${namaBarangMutasi} (${aktualQty} ${requests[0].satuan}) di ${aktualVendor}`,
            status: 'APPROVED',
            referensi_id: firstInsertedDetailId
        };
        await supabase.from('mutasi_kas').insert(payloadMutasi);

        const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'admin');
        if (admins) {
            const notifPromises = admins.map(adm =>
                kirimNotifikasi(adm.id, 'Nota Perlu Validasi', `Tim Purchasing baru saja menyelesaikan belanja: ${namaBarangMutasi}. Cek Nota!`)
            );
            await Promise.all(notifPromises);
        }

        modal.style.display = 'none';
        btnSimpan.disabled = false;
        btnSimpan.innerText = "Simpan";
        loadBelanjaan();
    });

    loadBelanjaan();
});