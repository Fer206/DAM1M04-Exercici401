document.addEventListener('DOMContentLoaded', () => {
    initThemes();
    initDashboard();
    initFormValidation();
    initStockColors();
});

/* Gestión de Temas */
function initThemes() {
    const selector = document.getElementById('theme-selector');
    const body = document.body;
    
    // Cargar tema guardado
    const savedTheme = localStorage.getItem('erp-theme') || 'theme-light';
    body.className = savedTheme;
    if (selector) selector.value = savedTheme;

    if (selector) {
        selector.addEventListener('change', (e) => {
            const theme = e.target.value;
            body.className = theme;
            localStorage.setItem('erp-theme', theme);
        });
    }
}

/**
 * Gestión del Dashboard
 */
function initDashboard() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            
            // Toggle buttons
            tabs.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Toggle content
            document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
            document.getElementById(`content-${tabId}`).classList.remove('hidden');
        });
    });

    const toggleCompact = document.getElementById('toggle-compact');
    if (toggleCompact) {
        toggleCompact.addEventListener('click', () => {
            document.getElementById('kpi-grid').classList.toggle('compact');
            const isCompact = document.getElementById('kpi-grid').classList.contains('compact');
            localStorage.setItem('erp-compact', isCompact);
        });
        
        if (localStorage.getItem('erp-compact') === 'true') {
            document.getElementById('kpi-grid').classList.add('compact');
        }
    }
}

/* Validación de Formularios */
function initFormValidation() {
    const productForm = document.getElementById('product-form');
    if (productForm) {
        productForm.addEventListener('submit', (e) => {
            let valid = true;
            
            // Nom
            const name = document.getElementById('name');
            if (name.value.trim().length < 3) {
                showError('name');
                valid = false;
            } else {
                hideError('name');
            }

            // Categoria
            const category = document.getElementById('category');
            if (category.value.trim() === '') {
                showError('category');
                valid = false;
            } else {
                hideError('category');
            }

            // Preu
            const price = document.getElementById('price');
            if (parseFloat(price.value) <= 0 || isNaN(parseFloat(price.value))) {
                showError('price');
                valid = false;
            } else {
                hideError('price');
            }

            // Stock
            const stock = document.getElementById('stock');
            if (parseInt(stock.value) < 0 || isNaN(parseInt(stock.value)) || !Number.isInteger(parseFloat(stock.value))) {
                showError('stock');
                valid = false;
            } else {
                hideError('stock');
            }

            if (!valid) e.preventDefault();
        });
    }

    const customerForm = document.getElementById('customer-form');
    if (customerForm) {
        customerForm.addEventListener('submit', (e) => {
            let valid = true;

            const name = document.getElementById('name');
            if (name.value.trim() === '') {
                showError('name');
                valid = false;
            } else {
                hideError('name');
            }

            const email = document.getElementById('email');
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.value)) {
                showError('email');
                valid = false;
            } else {
                hideError('email');
            }

            const phone = document.getElementById('phone');
            if (phone.value.trim().length < 9) {
                showError('phone');
                valid = false;
            } else {
                hideError('phone');
            }

            if (!valid) e.preventDefault();
        });
    }
}


/* Mostra error */
function showError(fieldId) {
    const input = document.getElementById(fieldId);
    const error = document.getElementById(`error-${fieldId}`);
    input.classList.add('error');
    error.classList.remove('hidden');
}

/* Oculta error */
function hideError(fieldId) {
    const input = document.getElementById(fieldId);
    const error = document.getElementById(`error-${fieldId}`);
    input.classList.remove('error');
    error.classList.add('hidden');
}

/* Código de Colores de Stock */
function initStockColors() {
    const toggles = document.querySelectorAll('#toggle-stock-colors');
    toggles.forEach(toggle => {
        toggle.addEventListener('click', () => {
            const active = body.classList.toggle('show-stock-colors');
            localStorage.setItem('erp-show-stock', active);
            applyStockColors();
        });
    });

    const body = document.body;
    if (localStorage.getItem('erp-show-stock') === 'true') {
        body.classList.add('show-stock-colors');
        applyStockColors();
    }
}

function applyStockColors() {
    const rows = document.querySelectorAll('.product-row');
    const show = document.body.classList.contains('show-stock-colors');

    rows.forEach(row => {
        const stock = parseInt(row.getAttribute('data-stock'));
        const cell = row.querySelector('.stock-cell');
        
        // Limpiar clases
        cell.classList.remove('stock-ok', 'stock-warning', 'stock-critical');
        row.classList.remove('stock-bg-ok', 'stock-bg-warning', 'stock-bg-critical');

        if (show) {
            if (stock > 10) {
                cell.classList.add('stock-ok');
                row.classList.add('stock-bg-ok');
            } else if (stock > 0) {
                cell.classList.add('stock-warning');
                row.classList.add('stock-bg-warning');
            } else {
                cell.classList.add('stock-critical');
                row.classList.add('stock-bg-critical');
            }
        }
    });
}
