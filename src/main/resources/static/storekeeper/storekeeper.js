/* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });
