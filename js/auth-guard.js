// js/auth-guard.js
const DEV_MODE = false; // Pastikan false untuk mengunci sistem
if (DEV_MODE) {
    console.warn("WARNING: DEV MODE ACTIVE - AUTH BYPASSED");
} else {
    // Cek custom session yang baru kita buat
    const session = localStorage.getItem('arasa_session');
    const currentPath = window.location.pathname;
    // Tendang ke halaman login jika tidak ada sesi
    if (!session && currentPath !== '/' && !currentPath.endsWith('index.html')) {
        window.location.replace('/');
    }
}