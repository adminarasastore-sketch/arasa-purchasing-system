import { supabase } from './supabase-client.js';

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
    const listContainer = document.getElementById('validasi-list');
    const sessionData = localStorage.getItem('arasa_session');
    
    if (!sessionData) {
        window.location.replace('/');
        return;
    }

    const { data: requests, error } = await supabase
        .from('purchase_requests')
        .select(`*, items_master(nama_barang), profiles!purchase_requests_kepala_divisi_id_fkey(full_name, divisi), purchase_details(*)`)
        .eq('status', 'Dibelanjakan')
        .order('updated_at', { ascending: true });

    if (error) {
        listContainer.innerHTML = `<div style="color: red; text-align: center;">Gagal memuat data: ${error.message}</div>`;
        return;
    }

    if (!requests || requests.length === 0) {
        listContainer.innerHTML = `<div class="glass-card" style="text-align: center; color: var(--text-muted); font-weight: 600; padding: 2rem 1rem;">Sudah aman semua nih...</div>`;
        return;
    }

    listContainer.innerHTML = '';
    
    requests.forEach(req => {
        const namaBarang = req.nama_barang_custom || (req.items_master ? req.items_master.nama_barang : `Item #${req.id}`);
        
        // Pake reduce buat totalan harga kalau detailnya lebih dari satu
        const det = req.purchase_details && req.purchase_details.length > 0 ? req.purchase_details[0] : null;
        const vendorEst = det && det.nama_vendor_custom ? det.nama_vendor_custom : (req.vendor_estimasi || '-');
        const namaPemesan = req.profiles?.full_name || 'Tanpa Nama';
        const divisiPemesan = req.profiles?.divisi || 'Tanpa Divisi';
        
        let ruteBadge = req.rute_belanja === 'online' 
            ? `<span class="badge-rute online"><i class="ph ph-shopping-bag"></i> Online</span>` 
            : `<span class="badge-rute lapangan"><i class="ph ph-scooter"></i> Lapangan</span>`;
        
        const hrgSatuanLap = det ? (det.harga_satuan_aktual || 0) : 0;
        const hrgTotalLap = req.purchase_details ? req.purchase_details.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0) : 0;
        const detId = det ? det.id : '';

        const cardHtml = `
            <div class="glass-card">
                <div class="card-header-flex">
                    <div class="card-badges">
                        <span class="badge-status">Menunggu Validasi</span>
                        ${ruteBadge}
                    </div>
                    <span class="card-qty">${req.qty} ${req.satuan}</span>
                </div>
                
                <h3 class="card-item-title">${namaBarang}</h3>
                
                <div class="card-meta-info">
                    <div><i class="ph ph-storefront"></i> Toko: <strong>${vendorEst}</strong></div>
                    <div><i class="ph ph-user"></i> Pemesan: ${namaPemesan} (${divisiPemesan})</div>
                </div>

                <button onclick="window.bukaModalValidasi('${req.id}', '${detId}', '${namaBarang}', '${req.qty}', '${req.satuan}', '${vendorEst}', '${hrgSatuanLap}', '${hrgTotalLap}')" class="glass-btn accent flex-1">
                    <i class="ph ph-check-square-offset" style="font-size: 1.2rem;"></i> Review & Validasi
                </button>
            </div>
        `;
        listContainer.innerHTML += cardHtml;
    });

    const inQty = document.getElementById('val-qty');
    const inSatuan = document.getElementById('val-harga-satuan');
    const inTotal = document.getElementById('val-harga-total');
    const warningKurang = document.getElementById('peringatan-kurang');
    const valQtyAwal = document.getElementById('val-qty-awal');

    inQty.addEventListener('input', () => {
        const qtyAktual = parseFloat(inQty.value) || 0;
        const qtyAwal = parseFloat(valQtyAwal.value) || 0;
        if (qtyAktual > 0 && qtyAktual < qtyAwal) { warningKurang.style.display = 'block'; } 
        else { warningKurang.style.display = 'none'; }
        
        const sat = unformatRupiah(inSatuan.value);
        if (sat) inTotal.value = formatRupiah(Math.round(sat * qtyAktual));
    });

    inSatuan.addEventListener('input', function() {
        this.value = formatRupiah(this.value);
        const qty = parseFloat(inQty.value) || 1;
        const sat = unformatRupiah(this.value);
        inTotal.value = formatRupiah(Math.round(qty * sat));
    });

    inTotal.addEventListener('input', function() {
        this.value = formatRupiah(this.value);
        const qty = parseFloat(inQty.value) || 1;
        const tot = unformatRupiah(this.value);
        inSatuan.value = formatRupiah(Math.round(tot / qty));
    });
});

window.bukaModalValidasi = (id, detailId, nama, qty, satuan, vendor, hrgSatuan, hrgTotal) => {
    document.getElementById('val-id').value = id;
    document.getElementById('val-qty-awal').value = qty;
    document.getElementById('modal-validasi').setAttribute('data-detail-id', detailId);
    document.getElementById('modal-item-name').innerText = nama;
    document.getElementById('modal-qty-req').innerText = `${qty} ${satuan}`;
    document.getElementById('val-qty').value = qty; 
    document.getElementById('val-satuan').innerText = satuan;
    document.getElementById('val-vendor').value = vendor !== '-' ? vendor : '';
    
    document.getElementById('val-harga-satuan').value = hrgSatuan != '0' ? formatRupiah(hrgSatuan) : '';
    document.getElementById('val-harga-total').value = hrgTotal != '0' ? formatRupiah(hrgTotal) : '';
    
    document.getElementById('peringatan-kurang').style.display = 'none';
    document.getElementById('modal-validasi').classList.add('active');
};

window.simpanValidasi = async () => {
    const btn = document.querySelector('#form-validasi button[type="submit"]');
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Menyimpan...';
    btn.disabled = true;

    try {
        const user = JSON.parse(localStorage.getItem('arasa_session'));
        const { data: verifyRole } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        if (!verifyRole || verifyRole.role !== 'admin') { 
            alert('Akses Ditolak: Peran akun Anda bukan Admin!'); 
            btn.innerHTML = '<i class="ph ph-floppy-disk"></i> Simpan';
            btn.disabled = false;
            return; 
        }

        const reqId = parseInt(document.getElementById('val-id').value);
        const detailIdStr = document.getElementById('modal-validasi').getAttribute('data-detail-id');
        const qtyAwal = parseFloat(document.getElementById('val-qty-awal').value);
        
        const qtyAktual = parseFloat(document.getElementById('val-qty').value);
        const hrgSatuan = unformatRupiah(document.getElementById('val-harga-satuan').value);
        const hrgTotal = unformatRupiah(document.getElementById('val-harga-total').value);
        
        const namaBarang = document.getElementById('modal-item-name').innerText;
        const satuanBarang = document.getElementById('val-satuan').innerText;
        let vendorAktual = document.getElementById('val-vendor').value.trim();
        
        vendorAktual = vendorAktual.replace(/\w\S*/g, function(txt) {
            return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
        });

        const { data: origData, error: errOrig } = await supabase.from('purchase_requests').select('*').eq('id', reqId).single();
        if (errOrig) throw errOrig;

        let oldHrgTotal = 0;
        if (detailIdStr && detailIdStr !== 'null' && detailIdStr !== '') {
            const { data: oldDetail } = await supabase.from('purchase_details').select('harga_total_aktual').eq('id', parseInt(detailIdStr)).single();
            if (oldDetail) {
                oldHrgTotal = parseFloat(oldDetail.harga_total_aktual) || 0;
            }
        }

        const selisih = oldHrgTotal - hrgTotal;

        if (selisih > 0) {
            await supabase.from('mutasi_kas').insert({
                user_id: user.id,
                tipe_transaksi: 'IN',
                kategori: 'KOREKSI',
                nominal: selisih,
                keterangan: `Koreksi Sistem: Refund nominal belanja ${namaBarang} (Kelebihan input lapangan)`,
                status: 'APPROVED'
            });
        } else if (selisih < 0) {
            await supabase.from('mutasi_kas').insert({
                user_id: user.id,
                tipe_transaksi: 'OUT',
                kategori: 'KOREKSI',
                nominal: Math.abs(selisih),
                keterangan: `Koreksi Sistem: Penyesuaian belanja ${namaBarang} (Kekurangan input lapangan)`,
                status: 'APPROVED'
            });
        }

        const detailPayload = {
            admin_id: user.id,
            nama_vendor_custom: vendorAktual,
            harga_satuan_aktual: hrgSatuan,
            harga_total_aktual: hrgTotal,
            qty_aktual: qtyAktual
        };

        // Insert / Update detail duluan
        if (detailIdStr && detailIdStr !== 'null' && detailIdStr !== '') {
            const { error: errDetailUpdate } = await supabase.from('purchase_details').update(detailPayload).eq('id', parseInt(detailIdStr));
            if (errDetailUpdate) throw errDetailUpdate;
        } else {
            detailPayload.request_id = reqId;
            const { error: errDetailInsert } = await supabase.from('purchase_details').insert([detailPayload]);
            if (errDetailInsert) throw errDetailInsert;
        }

        // Master Upserts
        await supabase.from('items_master').upsert({ nama_barang: namaBarang, satuan_default: satuanBarang }, { onConflict: 'nama_barang' });
        await supabase.from('vendor_history').upsert({ nama_vendor: vendorAktual }, { onConflict: 'nama_vendor' });

        // Update status ditaruh terakhir biar Atomik
        const sisaBarang = qtyAwal - qtyAktual;
        if (sisaBarang > 0) {
            const backorder = { ...origData };
            delete backorder.id; delete backorder.created_at; delete backorder.updated_at;
            backorder.qty = sisaBarang;
            backorder.status = 'disetujui_admin'; 
            backorder.parent_request_id = reqId; 
            backorder.keterangan = (backorder.keterangan || '') + ` (Sisa parsial dari ID ${reqId})`;
            
            await supabase.from('purchase_requests').insert([backorder]);
            await supabase.from('purchase_requests').update({ qty: qtyAktual, status: 'Selesai' }).eq('id', reqId);
        } else {
            await supabase.from('purchase_requests').update({ status: 'Selesai' }).eq('id', reqId);
        }

        alert('Berhasil! Nota tervalidasi dan Ledger Purchasing telah diperbarui otomatis jika ada selisih.');
        window.location.reload();

    } catch (err) {
        alert('Terjadi kesalahan: ' + err.message);
        btn.innerHTML = '<i class="ph ph-floppy-disk"></i> Simpan';
        btn.disabled = false;
    }
};