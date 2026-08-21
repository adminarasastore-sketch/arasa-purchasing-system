import { supabase, kirimNotifikasi } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', () => {
    const sessionData = localStorage.getItem('arasa_session');
    if (!sessionData) {
        alert("Sesi login tidak valid! Silakan login ulang.");
        window.location.replace('/');
        return;
    }
    const user = JSON.parse(sessionData);
    const draftKey = `draft_pengajuan_${user.id}`;

    const inputBarang = document.getElementById('input-barang');
    const dropdownBarang = document.getElementById('dropdown-barang');
    const hiddenItemId = document.getElementById('hidden-item-id');
    const inputSatuan = document.getElementById('input-satuan');
    const form = document.getElementById('form-pengajuan');
    const daftarKeranjangEl = document.getElementById('daftar-keranjang');
    const btnKirimSemua = document.getElementById('btn-kirim-semua');
    
    let timeout = null;
    let keranjangPengajuan = JSON.parse(localStorage.getItem(draftKey)) || [];
      
    inputSatuan.readOnly = true;
    inputSatuan.style.backgroundColor = 'rgba(0,0,0,0.03)';
    inputSatuan.style.cursor = 'not-allowed';

    function saveDraft() {
        localStorage.setItem(draftKey, JSON.stringify(keranjangPengajuan));
    }

    async function renderDropdownBarang(keyword = '') {
        let query = supabase.from('items_master').select('id, nama_barang, satuan_default');
        if (keyword) query = query.ilike('nama_barang', `%${keyword}%`);
        
        const { data, error } = await query.limit(10);
        if (error || !data || data.length === 0) {
            dropdownBarang.style.display = 'none';
            return;
        }
        
        dropdownBarang.innerHTML = '';
        data.forEach(item => {
            const div = document.createElement('div');
            div.className = 'autocomplete-item';
            div.innerHTML = `<strong>${item.nama_barang}</strong> <span style="font-size: 0.75rem; color: #64748b;">(${item.satuan_default || 'Pcs'})</span>`;
            
            div.addEventListener('click', () => {
                inputBarang.value = item.nama_barang;
                hiddenItemId.value = item.id;
                inputSatuan.value = item.satuan_default || 'Pcs'; 
                dropdownBarang.style.display = 'none';
            });
            dropdownBarang.appendChild(div);
        });
        dropdownBarang.style.display = 'block';
    }

    inputBarang.addEventListener('focus', () => {
        if (!inputBarang.value) renderDropdownBarang('');
        else renderDropdownBarang(inputBarang.value.trim());
    });

    inputBarang.addEventListener('input', (e) => {
        const keyword = e.target.value.trim();
        hiddenItemId.value = ''; 
        inputSatuan.value = '';
        clearTimeout(timeout);
        timeout = setTimeout(() => { renderDropdownBarang(keyword); }, 300);
    });

    document.addEventListener('click', (e) => {
        if (!inputBarang.parentElement.contains(e.target) && !dropdownBarang.contains(e.target)) {
            dropdownBarang.style.display = 'none';
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const itemId = hiddenItemId.value;
        const barang = inputBarang.value.trim();
        const satuan = inputSatuan.value.trim();
        const qty = parseFloat(document.getElementById('input-qty').value);
        const keterangan = document.getElementById('input-keterangan').value.trim();

        if (!itemId || !satuan) {
            alert("Harap pilih nama barang dari daftar dropdown yang tersedia. Anda tidak bisa mengetik barang secara manual.");
            inputBarang.focus();
            return;
        }

        keranjangPengajuan.push({
            id_sementara: Date.now(),
            item_id: parseInt(itemId),
            nama_barang_custom: null,
            nama_tampil: barang, 
            qty: qty,
            satuan: satuan,
            keterangan: keterangan
        });

        saveDraft(); 
        form.reset();
        hiddenItemId.value = ''; inputSatuan.value = ''; inputBarang.focus();
        renderKeranjang();
    });

    function renderKeranjang() {
        daftarKeranjangEl.innerHTML = '';
        if (keranjangPengajuan.length === 0) {
            daftarKeranjangEl.innerHTML = `<li style="text-align: center; color: #94a3b8; font-size: 0.8rem; padding: 1.5rem 0; font-weight: 600;">Belum ada draft item.</li>`;
            btnKirimSemua.classList.add('hide-element');
            return;
        }

        keranjangPengajuan.forEach((item) => {
            const li = document.createElement('li');
            li.style.cssText = "display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid rgba(0,0,0,0.05);";
            li.innerHTML = `
                <div style="flex: 1;">
                    <div style="color: var(--text-dark); font-weight: 800; font-size: 0.85rem; margin-bottom: 2px;">${item.nama_tampil}</div>
                    <div style="font-size: 0.7rem; color: var(--primary); font-weight: 700;">${item.qty} ${item.satuan}</div>
                    ${item.keterangan ? `<div style="font-size: 0.65rem; color: var(--text-muted); margin-top: 2px;">Keterangan: ${item.keterangan}</div>` : ''}
                </div>
                <button class="btn-hapus-item" data-id="${item.id_sementara}" style="background: rgba(239,68,68,0.1); color: #ef4444; border: none; padding: 6px; border-radius: 8px; cursor: pointer; display: flex; justify-content: center; align-items: center;"><i class="ph ph-trash" style="pointer-events: none;"></i></button>
            `;
            daftarKeranjangEl.appendChild(li);
        });
        btnKirimSemua.classList.remove('hide-element');
    }

    daftarKeranjangEl.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-hapus-item')) {
            const idHapus = parseInt(e.target.getAttribute('data-id'));
            keranjangPengajuan = keranjangPengajuan.filter(item => item.id_sementara !== idHapus);
            saveDraft(); renderKeranjang();
        }
    });

    btnKirimSemua.addEventListener('click', async () => {
        if (keranjangPengajuan.length === 0) return;
        if (!confirm(`Kirim ${keranjangPengajuan.length} item ke admin?`)) return;

        btnKirimSemua.disabled = true;
        btnKirimSemua.innerText = "Mengirim...";

        const { data: verifyRole } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        if (!verifyRole || (verifyRole.role !== 'kepala_divisi' && verifyRole.role !== 'kepala')) { 
            alert('Akses Ditolak: Peran akun Anda tidak valid untuk aksi ini!'); 
            btnKirimSemua.disabled = false;
            btnKirimSemua.innerHTML = `<i class="ph ph-paper-plane-tilt" style="font-size: 1.2rem;"></i> Kirim Pengajuan`;
            return; 
        }

        const payloadBulk = keranjangPengajuan.map(item => ({
            kepala_divisi_id: user.id,
            item_id: item.item_id,
            nama_barang_custom: null,
            qty: item.qty,
            satuan: item.satuan,
            keterangan: item.keterangan,
            status: 'Diajukan'
        }));

        const { error } = await supabase.from('purchase_requests').insert(payloadBulk);

        if (error) {
            alert("Gagal: " + error.message);
            btnKirimSemua.disabled = false;
            btnKirimSemua.innerHTML = `<i class="ph ph-paper-plane-tilt" style="font-size: 1.2rem;"></i> Kirim Pengajuan`;
        } else {
            alert("Pengajuan berhasil dikirim!");
            
            const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'admin');
            if (admins) {
                const notifPromises = admins.map(adm => 
                    kirimNotifikasi(adm.id, 'Pengajuan Baru', `Ada ${keranjangPengajuan.length} item belanja diajukan oleh divisi ${user.divisi || 'Anda'}.`)
                );
                await Promise.all(notifPromises);
            }

            keranjangPengajuan = [];
            localStorage.removeItem(draftKey); 
            renderKeranjang();
            btnKirimSemua.disabled = false;
            btnKirimSemua.innerHTML = `<i class="ph ph-paper-plane-tilt" style="font-size: 1.2rem;"></i> Kirim Pengajuan`;
        }
    });

    renderKeranjang();
});