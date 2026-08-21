// js/auth.js
import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', () => {
    // Cegah user yang sudah login melihat halaman ini lagi
    const session = localStorage.getItem('arasa_session');
    if (session) {
        const user = JSON.parse(session);
        redirectUser(user.role);
    }

    const formLogin = document.getElementById('form-login');
    const btnLogin = document.getElementById('btn-login');

    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        btnLogin.disabled = true;
        btnLogin.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i> Memverifikasi...`;

        const inputUsername = document.getElementById('username').value.trim();
        const inputPin = document.getElementById('pin').value.trim();

        // Cari kecocokan Username dan PIN di tabel profiles
        const { data: userData, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('username', inputUsername)
            .eq('pin', inputPin)
            .single();

        if (error || !userData) {
            alert('Akses Ditolak: Username atau PIN tidak valid!');
            resetBtn();
            return;
        }

        // Simpan sesi custom kita ke LocalStorage (Simpan seluruh objek user)
        localStorage.setItem('arasa_session', JSON.stringify(userData));
        
        // Lempar ke dasbor sesuai Role
        redirectUser(userData.role);
    });

    function redirectUser(role) {
        const r = role.toLowerCase();
        if (r === 'admin') window.location.replace('/admin/dashboard.html');
        else if (r === 'kepala' || r === 'kepala_divisi') window.location.replace('/kepala-divisi/dashboard.html');
        else if (r === 'purchasing') window.location.replace('/purchasing/daftar-belanja.html');
        else {
            alert('Jabatan tidak dikenali!');
            resetBtn();
        }
    }

    function resetBtn() {
        btnLogin.disabled = false;
        btnLogin.innerHTML = `Masuk Sistem <i class="ph ph-arrow-right"></i>`;
    }
});