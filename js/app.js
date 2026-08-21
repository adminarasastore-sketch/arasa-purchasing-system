import { supabase, escapeHtml } from './supabase-client.js';

const sessionValid = localStorage.getItem('arasa_session');
const currentGlobalPath = window.location.pathname;

if (!sessionValid && currentGlobalPath !== '/' && !currentGlobalPath.endsWith('index.html')) {
    window.location.replace('/');
}

document.addEventListener('DOMContentLoaded', () => {
    const navbarPlaceholder = document.getElementById('navbar-placeholder');
    if (navbarPlaceholder) {
        const role = navbarPlaceholder.getAttribute('data-role');
        if (role) {
            fetch(`/components/nav-${role}.html`)
                .then(response => {
                    if (!response.ok) throw new Error('Gagal memuat komponen navigasi.');
                    return response.text();
                })
                .then(html => {
                    navbarPlaceholder.innerHTML = html;
                    
                    const currentPath = window.location.pathname;
                    const dockItems = navbarPlaceholder.querySelectorAll('.dock-item');
                    dockItems.forEach(item => {
                        item.classList.remove('active');
                        const href = item.getAttribute('href');
                        if (href && href !== '#' && currentPath.includes(href)) {
                            item.classList.add('active');
                        }
                    });
                    
                    if (currentPath.endsWith('/') || currentPath.endsWith(role)) {
                        const homeBtn = navbarPlaceholder.querySelector('[href="dashboard.html"]');
                        if (homeBtn) homeBtn.classList.add('active');
                    }
                })
                .catch(error => {
                    // Refactor: Error langsung di-render ke UI, tanpa console mentah
                    navbarPlaceholder.innerHTML = `<div style="background: rgba(239,68,68,0.1); color: #ef4444; padding: 10px; text-align: center; border-top: 1px solid rgba(239,68,68,0.2); font-weight: 700; font-size: 0.8rem;">Gagal memuat menu navigasi. Muat ulang halaman.</div>`;
                });
        }
    }

    const initNotifications = async () => {
        const session = localStorage.getItem('arasa_session');
        if (!session) return;
        const user = JSON.parse(session);
        
        const bellBtns = document.querySelectorAll('.btn-notification-bell');
        if (bellBtns.length === 0) return;

        const modalHTML = `
            <div id="modal-notif-global" class="modal-overlay">
                <div class="modal-content" style="max-height: 70vh; display: flex; flex-direction: column;">
                    <div class="modal-header">
                        <h3 class="modal-title-clean" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                            <i class="ph ph-bell-ringing"></i> Notifikasi
                        </h3>
                        <button id="btn-tutup-notif" style="background: #960b0b; color: #f8f6f0; width: max-content; padding: 6px 16px; border: none; border-radius: 10px; font-weight: 700; font-size: 0.8rem; cursor: pointer;">Tutup</button>
                    </div>
                    <div id="notif-list-container" style="overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 10px; margin-top: 10px;">
                        <div class="loading-text">Memuat...</div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modalNotif = document.getElementById('modal-notif-global');
        const listNotif = document.getElementById('notif-list-container');
        document.getElementById('btn-tutup-notif').addEventListener('click', () => modalNotif.classList.remove('active'));

        const fetchNotif = async () => {
            try {
                const { data, error } = await supabase
                    .from('notifications')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false })
                    .limit(20);
                    
                if (error) throw error;
                
                if (data) {
                    const unreadCount = data.filter(n => !n.is_read).length;
                    bellBtns.forEach(btn => {
                        const dot = btn.querySelector('.notification-badge-dot');
                        if (dot) dot.style.display = unreadCount > 0 ? 'block' : 'none';
                    });
                    return data;
                }
            } catch (err) {
                // Biarkan silent error agar tidak mengganggu UI user
                return [];
            }
            return [];
        };
        
        let notifData = await fetchNotif();
        
        bellBtns.forEach(btn => {
            btn.addEventListener('click', async () => {
                modalNotif.classList.add('active');
                listNotif.innerHTML = '';
                
                if (notifData.length === 0) {
                    listNotif.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 2rem 0;">Belum ada pemberitahuan.</div>';
                    return;
                }
                
                notifData.forEach(n => {
                    const bg = n.is_read ? 'transparent' : 'rgba(92, 17, 22, 0.05)';
                    const border = n.is_read ? '1px dashed var(--glass-border)' : '1px solid var(--primary)';
                    
                    // Refactor: Terapkan escapeHtml agar title dan message aman dari script injeksi
                    listNotif.innerHTML += `
                        <div style="background: ${bg}; border: ${border}; padding: 12px; border-radius: 12px;">
                            <div style="font-weight: 800; color: var(--text-dark); font-size: 0.9rem; margin-bottom: 4px;">${escapeHtml(n.title)}</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(n.message)}</div>
                        </div>
                    `;
                });
                
                const unreadIds = notifData.filter(n => !n.is_read).map(n => n.id);
                if (unreadIds.length > 0) {
                    try {
                        await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds);
                        bellBtns.forEach(b => {
                            const dot = b.querySelector('.notification-badge-dot');
                            if (dot) dot.style.display = 'none';
                        });
                        notifData = notifData.map(n => ({ ...n, is_read: true }));
                    } catch(e) {}
                }
            });
        });
    };
    
    setTimeout(initNotifications, 500);
});