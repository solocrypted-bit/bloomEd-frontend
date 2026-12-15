// ===================== TOP BAR CONTROLS =====================
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('-translate-x-full');
}

function closeSidebar() {
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    document.getElementById('sidebar')?.classList.add('-translate-x-full');
}

document.addEventListener('pointerdown', event => {
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    const sidebar = document.getElementById('sidebar');
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!sidebar || sidebar.classList.contains('-translate-x-full') ||
        !target || sidebar.contains(target) || target.closest('[aria-label="Toggle sidebar"]')) return;
    closeSidebar();
}, true);
