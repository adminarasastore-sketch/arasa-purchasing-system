import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    
    // ==========================================
    // LOGIKA NAVIGASI TAB
    // ==========================================
    let isItemLoaded = false;
    let isVendorLoaded = false;

    document.querySelectorAll('.history-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.history-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.history-tab-content').forEach(c => c.classList.remove('active'));
            
            const target = e.target.getAttribute('data-target');
            e.target.classList.add('active');
            document.getElementById('tab-' + target).classList.add('active');
            
            // Lazy Load untuk menghemat request
            if(target === 'item' && !isItemLoaded) { loadItems(); isItemLoaded = true; }
            if(target === 'vendor' && !isVendorLoaded) { loadVendors(); isVendorLoaded = true; }
        });
    });

    // ==========================================
    // CRUD 1: AKUN (PROFILES)
    // ==========================================
    const listProfil = document.getElementById('list-profil');
    const formProfil = document.getElementById('form-profil');
    const inputIdProfil = document.getElementById('input-id-profil');
    
    let isEditProfil = false;

    // refactored logic: ubah tampilan list profil jadi flat tanpa card
    async function loadProfiles() {
        listProfil.innerHTML = `<div style="text-align: center; color: var(--text-muted);"><i class="ph ph-spinner-gap ph-spin"></i> Memuat...</div>`;
        const { data, error } = await supabase.from('profiles').select('*').order('full_name', { ascending: true });
        
        if (error || !data) {
            listProfil.innerHTML = `<div style="color: red;">Gagal memuat profil.</div>`;
            return;
        }
        
        listProfil.innerHTML = '';
        data.forEach(p => {
            const roleColor = p.role === 'admin' ? '#dc2626' : (p.role === 'purchasing' ? '#d97706' : '#16a34a');
            listProfil.innerHTML += `
                <div style="padding: 12px 4px; border-bottom: 1px solid rgba(0,0,0,0.05); cursor: pointer; transition: 0.2s;" onmouseover="this.style.background='rgba(0,0,0,0.02)'" onmouseout="this.style.background='transparent'" onclick="window.editProfile('${p.id}', '${p.username || ''}', '${p.pin || ''}', '${p.full_name}', '${p.role}', '${p.divisi}')">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <h4 style="margin: 0 0 4px 0; color: var(--text-dark);">${p.full_name || 'Tanpa Nama'}</h4>
                        <span style="font-size: 0.7rem; color: #fff; background: var(--text-muted); padding: 2px 6px; border-radius: 4px;">@${p.username || 'user'}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
                        <span><i class="ph ph-buildings"></i> ${p.divisi || 'Belum ada divisi'}</span>
                        <span style="color: ${roleColor}; font-weight: bold; text-transform: uppercase;">${p.role || '-'}</span>
                    </div>
                </div>
            `;
        });
    }

    window.editProfile = (id, username, pin, nama, role, divisi) => {
        isEditProfil = true;
        inputIdProfil.value = id;
        document.getElementById('input-username').value = username !== 'null' ? username : '';
        document.getElementById('input-pin').value = pin !== 'null' ? pin : '';
        document.getElementById('input-nama').value = nama !== 'null' ? nama : '';
        document.getElementById('input-role').value = role !== 'null' ? role : 'kepala';
        document.getElementById('input-divisi').value = divisi !== 'null' ? divisi : '';
        
        document.getElementById('form-title-akun').innerHTML = `<i class="ph ph-user-gear"></i> Update Karyawan`;
        document.getElementById('btn-simpan-profil').innerText = "Simpan Perubahan";
        document.getElementById('btn-batal-profil').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btn-batal-profil').addEventListener('click', () => {
        isEditProfil = false; formProfil.reset(); inputIdProfil.value = '';
        document.getElementById('form-title-akun').innerHTML = `<i class="ph ph-user-plus"></i> Buat Akun Baru`;
        document.getElementById('btn-simpan-profil').innerText = "Daftarkan Karyawan";
        document.getElementById('btn-batal-profil').style.display = 'none';
    });

    formProfil.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-simpan-profil');
        btn.disabled = true; btn.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i> Memproses...`;
        
        const payload = {
            username: document.getElementById('input-username').value.trim(),
            pin: document.getElementById('input-pin').value.trim(),
            full_name: document.getElementById('input-nama').value.trim(),
            role: document.getElementById('input-role').value,
            divisi: document.getElementById('input-divisi').value.trim()
        };

        const { error } = isEditProfil 
            ? await supabase.from('profiles').update(payload).eq('id', inputIdProfil.value)
            : await supabase.from('profiles').insert([payload]);

        if (error) alert("Gagal: " + error.message);
        else { alert("Sukses menyimpan data karyawan!"); document.getElementById('btn-batal-profil').click(); loadProfiles(); }
        btn.disabled = false;
    });

    // ==========================================
    // CRUD 2: MASTER ITEM
    // ==========================================
    let rawItems = [];
    const listItem = document.getElementById('list-item');
    const formItem = document.getElementById('form-item');
    const inputIdItem = document.getElementById('input-id-item');
    let isEditItem = false;

    async function loadItems() {
        listItem.innerHTML = `<div style="text-align: center; color: var(--text-muted);"><i class="ph ph-spinner-gap ph-spin"></i> Memuat...</div>`;
        const { data, error } = await supabase.from('items_master').select('*').order('nama_barang', { ascending: true });
        
        if (error) { listItem.innerHTML = `<div style="color: red;">Gagal memuat item.</div>`; return; }
        rawItems = data || [];
        renderItems(rawItems);
    }

    // refactored logic: ubah tampilan list item master jadi flat
    function renderItems(data) {
        listItem.innerHTML = '';
        if(data.length === 0) { listItem.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Tidak ada data.</div>`; return; }
        
        data.forEach(p => {
            listItem.innerHTML += `
                <div style="padding: 12px 4px; border-bottom: 1px solid rgba(0,0,0,0.05); display: flex; justify-content: space-between; align-items: center; transition: 0.2s;" onmouseover="this.style.background='rgba(0,0,0,0.02)'" onmouseout="this.style.background='transparent'">
                    <div>
                        <div style="font-weight: 800; color: var(--text-dark); text-transform: capitalize;">${p.nama_barang}</div>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Satuan: ${p.satuan_default}</div>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button onclick="window.editItem('${p.id}', \`${p.nama_barang}\`, '${p.satuan_default}')" style="background: rgba(37,99,235,0.1); color: #2563eb; border: none; padding: 6px; border-radius: 6px; cursor: pointer;"><i class="ph ph-pencil-simple"></i></button>
                        <button onclick="window.deleteItem('${p.id}')" style="background: rgba(239,68,68,0.1); color: #ef4444; border: none; padding: 6px; border-radius: 6px; cursor: pointer;"><i class="ph ph-trash"></i></button>
                    </div>
                </div>
            `;
        });
    }

    document.getElementById('search-item').addEventListener('input', (e) => {
        const key = e.target.value.toLowerCase();
        renderItems(rawItems.filter(i => i.nama_barang.toLowerCase().includes(key)));
    });

    window.editItem = (id, nama, satuan) => {
        isEditItem = true; inputIdItem.value = id;
        document.getElementById('input-nama-item').value = nama;
        document.getElementById('input-satuan-item').value = satuan;
        document.getElementById('form-title-item').innerHTML = `<i class="ph ph-pencil"></i> Edit Item`;
        document.getElementById('btn-simpan-item').innerText = "Update";
        document.getElementById('btn-batal-item').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btn-batal-item').addEventListener('click', () => {
        isEditItem = false; formItem.reset(); inputIdItem.value = '';
        document.getElementById('form-title-item').innerHTML = `<i class="ph ph-package"></i> Tambah Item Baru`;
        document.getElementById('btn-simpan-item').innerText = "Simpan Item";
        document.getElementById('btn-batal-item').style.display = 'none';
    });

    formItem.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            nama_barang: document.getElementById('input-nama-item').value.trim(),
            satuan_default: document.getElementById('input-satuan-item').value.trim()
        };
        const { error } = isEditItem ? await supabase.from('items_master').update(payload).eq('id', inputIdItem.value) : await supabase.from('items_master').insert([payload]);
        if (error) alert("Gagal: " + error.message); else { document.getElementById('btn-batal-item').click(); loadItems(); }
    });

    window.deleteItem = async (id) => {
        if(!confirm("Yakin hapus item ini?")) return;
        const { error } = await supabase.from('items_master').delete().eq('id', id);
        if (error) {
            alert("Gagal menghapus! Item ini kemungkinan sudah pernah dipakai di transaksi belanja. Silakan edit namanya saja daripada dihapus.");
        } else {
            loadItems();
        }
    };

    // ==========================================
    // CRUD 3: MASTER VENDOR
    // ==========================================
    let rawVendors = [];
    const listVendor = document.getElementById('list-vendor');
    const formVendor = document.getElementById('form-vendor');
    const inputIdVendor = document.getElementById('input-id-vendor');
    let isEditVendor = false;

    async function loadVendors() {
        listVendor.innerHTML = `<div style="text-align: center; color: var(--text-muted);"><i class="ph ph-spinner-gap ph-spin"></i> Memuat...</div>`;
        const { data, error } = await supabase.from('vendor_history').select('*').order('nama_vendor', { ascending: true });
        if (error) { listVendor.innerHTML = `<div style="color: red;">Gagal memuat vendor.</div>`; return; }
        rawVendors = data || [];
        renderVendors(rawVendors);
    }

    // refactored logic: ubah tampilan list vendor jadi flat
    function renderVendors(data) {
        listVendor.innerHTML = '';
        if(data.length === 0) { listVendor.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Tidak ada data.</div>`; return; }
        data.forEach(p => {
            listVendor.innerHTML += `
                <div style="padding: 12px 4px; border-bottom: 1px solid rgba(0,0,0,0.05); display: flex; justify-content: space-between; align-items: center; transition: 0.2s;" onmouseover="this.style.background='rgba(0,0,0,0.02)'" onmouseout="this.style.background='transparent'">
                    <div style="font-weight: 800; color: var(--text-dark); text-transform: capitalize;"><i class="ph ph-storefront"></i> ${p.nama_vendor}</div>
                    <div style="display: flex; gap: 8px;">
                        <button onclick="window.editVendor('${p.id}', \`${p.nama_vendor}\`)" style="background: rgba(37,99,235,0.1); color: #2563eb; border: none; padding: 6px; border-radius: 6px; cursor: pointer;"><i class="ph ph-pencil-simple"></i></button>
                        <button onclick="window.deleteVendor('${p.id}')" style="background: rgba(239,68,68,0.1); color: #ef4444; border: none; padding: 6px; border-radius: 6px; cursor: pointer;"><i class="ph ph-trash"></i></button>
                    </div>
                </div>
            `;
        });
    }

    document.getElementById('search-vendor').addEventListener('input', (e) => {
        const key = e.target.value.toLowerCase();
        renderVendors(rawVendors.filter(i => i.nama_vendor.toLowerCase().includes(key)));
    });

    window.editVendor = (id, nama) => {
        isEditVendor = true; inputIdVendor.value = id;
        document.getElementById('input-nama-vendor').value = nama;
        document.getElementById('form-title-vendor').innerHTML = `<i class="ph ph-pencil"></i> Edit Vendor`;
        document.getElementById('btn-simpan-vendor').innerText = "Update";
        document.getElementById('btn-batal-vendor').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btn-batal-vendor').addEventListener('click', () => {
        isEditVendor = false; formVendor.reset(); inputIdVendor.value = '';
        document.getElementById('form-title-vendor').innerHTML = `<i class="ph ph-storefront"></i> Tambah Vendor Baru`;
        document.getElementById('btn-simpan-vendor').innerText = "Simpan Vendor";
        document.getElementById('btn-batal-vendor').style.display = 'none';
    });

    formVendor.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = { nama_vendor: document.getElementById('input-nama-vendor').value.trim() };
        const { error } = isEditVendor ? await supabase.from('vendor_history').update(payload).eq('id', inputIdVendor.value) : await supabase.from('vendor_history').insert([payload]);
        if (error) alert("Gagal: " + error.message); else { document.getElementById('btn-batal-vendor').click(); loadVendors(); }
    });

    window.deleteVendor = async (id) => {
        if(!confirm("Yakin hapus vendor ini?")) return;
        const { error } = await supabase.from('vendor_history').delete().eq('id', id);
        if (error) {
            alert("Gagal menghapus! Vendor ini sudah terikat di riwayat belanja. Silakan edit namanya saja daripada dihapus.");
        } else {
            loadVendors();
        }
    };

    // Load awal cuma buat tab aktif (Akun)
    loadProfiles();
});