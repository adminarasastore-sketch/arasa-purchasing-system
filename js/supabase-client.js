import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const supabaseUrl = 'https://xdgvpecnogiyveinxlum.supabase.co';
const supabaseKey = 'sb_publishable_5NsO9uFr1BJVREAoGKSrmQ_B1loKha3';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Helper 1: Kirim Notifikasi (Error di-handle tanpa bikin crash)
export const kirimNotifikasi = async (userId, title, message) => {
    try {
        await supabase.from('notifications').insert({
            user_id: userId,
            title: title,
            message: message
        });
    } catch (err) {
        // Biarkan silent untuk user, cukup lempar warning buat dev
        console.warn("Notifikasi gagal terkirim (Abaikan jika koneksi lambat).");
    }
};

// Helper 2: Sanitasi Input Mencegah XSS Attack
export const escapeHtml = (str) => {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
};

// Helper 3: Promise Wrapper untuk Timeout API (8 Detik)
export const withTimeout = (promise, ms = 8000) => {
    let timeoutTimer;
    const timeoutPromise = new Promise((_, reject) => {
        timeoutTimer = setTimeout(() => reject(new Error(`Koneksi Timeout (${ms/1000} detik). Periksa internet Anda.`)), ms);
    });
    return Promise.race([
        promise,
        timeoutPromise
    ]).finally(() => clearTimeout(timeoutTimer));
};