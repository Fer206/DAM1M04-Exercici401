const express = require('express');
const router = express.Router();

// --- Helpers ---
const getPagination = (req) => {
    const pagina = parseInt(req.query.pagina) || 0;
    const limit = 10;
    const offset = pagina * limit;
    return { pagina, limit, offset };
};

// --- Dashboard ---
router.get('/', async (req, res) => {
    const { db, common } = res.locals;
    try {
        const today = new Date().toISOString().split('T')[0];
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

        const salesTodayRows = await db.query(`SELECT SUM(total) as val FROM sales WHERE DATE(sale_date) = '${today}'`);
        const salesMonthRows = await db.query(`SELECT SUM(total) as val FROM sales WHERE DATE(sale_date) >= '${monthStart}'`);
        const ordersTodayRows = await db.query(`SELECT COUNT(*) as val FROM sales WHERE DATE(sale_date) = '${today}'`);
        const ordersMonthRows = await db.query(`SELECT COUNT(*) as val FROM sales WHERE DATE(sale_date) >= '${monthStart}'`);
        const lowStockRows = await db.query(`SELECT COUNT(*) as val FROM products WHERE stock < 5 AND active = 1`);

        const kpis = {
            salesToday: salesTodayRows[0].val || 0,
            salesMonth: salesMonthRows[0].val || 0,
            ordersToday: ordersTodayRows[0].val || 0,
            ordersMonth: ordersMonthRows[0].val || 0,
            lowStock: lowStockRows[0].val || 0
        };

        const lastSalesRows = await db.query(`
            SELECT s.*, c.name as customer_name 
            FROM sales s 
            LEFT JOIN customers c ON s.customer_id = c.id 
            ORDER BY s.sale_date DESC LIMIT 5
        `);
        
        const topProductsRows = await db.query(`
            SELECT p.name, p.stock, SUM(si.qty) as total_sold 
            FROM sale_items si 
            JOIN products p ON si.product_id = p.id 
            GROUP BY p.id ORDER BY total_sold DESC LIMIT 5
        `);

        res.render('dashboard', { 
            kpis,
            lastSales: db.table_to_json(lastSalesRows),
            topProducts: db.table_to_json(topProductsRows),
            common
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al carregar el dashboard');
    }
});

// --- Products ---
router.get('/productes', async (req, res) => {
    const { db, common } = res.locals;
    try {
        const { pagina, limit, offset } = getPagination(req);
        const cerca = req.query.cerca || '';
        let where = '';
        if (cerca) {
            const c = cerca.replace(/'/g, "''");
            where = ` WHERE name LIKE '%${c}%' OR category LIKE '%${c}%'`;
        }
        const totalRows = await db.query(`SELECT COUNT(*) as total FROM products ${where}`);
        const total = totalRows[0].total;
        const productsRows = await db.query(`SELECT * FROM products ${where} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`);

        res.render('products', {
            products: db.table_to_json(productsRows),
            cerca, currentPage: pagina, prevPage: pagina - 1, nextPage: pagina + 1,
            hasPrev: pagina > 0, hasNext: offset + limit < total, common
        });
    } catch (error) { res.status(500).send(error.message); }
});

router.get('/producteAfegir', (req, res) => res.render('productForm', { common: res.locals.common }));
router.get('/producteEditar', async (req, res) => {
    const { db, common } = res.locals;
    const rows = await db.query(`SELECT * FROM products WHERE id = ${parseInt(req.query.id)}`);
    res.render('productForm', { product: db.table_to_json(rows)[0], common });
});

// --- Customers ---
router.get('/clients', async (req, res) => {
    const { db, common } = res.locals;
    try {
        const { pagina, limit, offset } = getPagination(req);
        const cerca = req.query.cerca || '';
        const vip = req.query.vip === '1';
        let query = `SELECT c.*, COUNT(s.id) as num_sales, COALESCE(SUM(s.total), 0) as total_spent FROM customers c LEFT JOIN sales s ON c.id = s.customer_id`;
        let where = cerca ? [`(c.name LIKE '%${cerca.replace(/'/g, "''")}%' OR c.email LIKE '%${cerca.replace(/'/g, "''")}%')`] : [];
        if (where.length > 0) query += ' WHERE ' + where.join(' AND ');
        query += ' GROUP BY c.id';
        if (vip) query = `SELECT * FROM (${query}) as t WHERE total_spent > 100`;
        const customersRows = await db.query(`${query} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`);
        res.render('clients', {
            customers: db.table_to_json(customersRows),
            cerca, vip, currentPage: pagina, prevPage: pagina - 1, nextPage: pagina + 1,
            hasPrev: pagina > 0, hasNext: customersRows.length === limit, common
        });
    } catch (error) { res.status(500).send(error.message); }
});

router.get('/clientAfegir', (req, res) => res.render('clientForm', { common: res.locals.common }));
router.get('/clientEditar', async (req, res) => {
    const { db, common } = res.locals;
    const rows = await db.query(`SELECT * FROM customers WHERE id = ${parseInt(req.query.id)}`);
    res.render('clientForm', { customer: db.table_to_json(rows)[0], common });
});

router.get('/clientFitxa', async (req, res) => {
    const { db, common } = res.locals;
    const id = parseInt(req.query.id);
    const customerRows = await db.query(`SELECT c.*, COALESCE(SUM(s.total), 0) as total_spent, COUNT(s.id) as num_sales FROM customers c LEFT JOIN sales s ON c.id = s.customer_id WHERE c.id = ${id} GROUP BY c.id`);
    const customer = db.table_to_json(customerRows)[0];
    if (customer) customer.avg_ticket = customer.num_sales > 0 ? (customer.total_spent / customer.num_sales).toFixed(2) : 0;
    const salesRows = await db.query(`SELECT * FROM sales WHERE customer_id = ${id} ORDER BY sale_date DESC LIMIT 10`);
    res.render('clientFitxa', { customer, sales: db.table_to_json(salesRows), common });
});

// --- Sales ---
router.get('/vendes', async (req, res) => {
    const { db, common } = res.locals;
    const { pagina, limit, offset } = getPagination(req);
    const salesRows = await db.query(`SELECT s.*, c.name as customer_name FROM sales s LEFT JOIN customers c ON s.customer_id = c.id ORDER BY s.sale_date DESC LIMIT ${limit} OFFSET ${offset}`);
    res.render('vendes', { sales: db.table_to_json(salesRows), currentPage: pagina, prevPage: pagina - 1, nextPage: pagina + 1, hasPrev: pagina > 0, hasNext: salesRows.length === limit, common });
});

router.get('/vendaDetall', async (req, res) => {
    const { db, common } = res.locals;
    const id = parseInt(req.query.id);
    try {
        const saleRows = await db.query(`SELECT s.*, c.name as customer_name, c.email as customer_email FROM sales s LEFT JOIN customers c ON s.customer_id = c.id WHERE s.id = ${id}`);
        const sale = db.table_to_json(saleRows)[0];
        
        if (!sale) return res.status(404).send('Venda no trobada');

        const itemsRows = await db.query(`SELECT si.*, p.name as product_name FROM sale_items si JOIN products p ON si.product_id = p.id WHERE si.sale_id = ${id}`);
        
        res.render('vendaDetall', { 
            sale, 
            items: db.table_to_json(itemsRows),
            common 
        });
    } catch (error) {
        res.status(500).send(error.message);
    }
});

router.get('/vendaAfegir', async (req, res) => {
    const { db, common } = res.locals;
    const customersRows = await db.query('SELECT id, name FROM customers ORDER BY name');
    const productsRows = await db.query('SELECT id, name, price, stock FROM products WHERE active = 1 AND stock > 0 ORDER BY name');
    res.render('vendaForm', { 
        customers: db.table_to_json(customersRows), 
        products: db.table_to_json(productsRows),
        common 
    });
});

// --- CRUD Genèric ---
router.post('/create', async (req, res) => {
    const { db } = res.locals;
    const { taula, ...data } = req.body;
    try {
        if (taula === 'productes') {
            await db.query(`INSERT INTO products (name, category, price, stock, active) VALUES ('${data.name.replace(/'/g, "''")}', '${data.category.replace(/'/g, "''")}', ${parseFloat(data.price)}, ${parseInt(data.stock)}, ${parseInt(data.active)})`);
            res.redirect('/productes');
        } else if (taula === 'clients') {
            await db.query(`INSERT INTO customers (name, email, phone) VALUES ('${data.name.replace(/'/g, "''")}', '${data.email.replace(/'/g, "''")}', '${data.phone.replace(/'/g, "''")}')`);
            res.redirect('/clients');
        } else if (taula === 'vendes') {
            // Lògica Complexa: Venda amb línies i control d'stock
            const customerId = parseInt(data.customer_id);
            const method = data.payment_method;
            const items = JSON.parse(data.items_json); // Rebrem JSON des del frontend
            let total = 0;
            items.forEach(item => total += item.qty * item.price);

            const result = await db.query(`INSERT INTO sales (customer_id, payment_method, total) VALUES (${customerId}, '${method}', ${total})`);
            const saleId = result.insertId;

            for (const item of items) {
                const lineTotal = item.qty * item.price;
                await db.query(`INSERT INTO sale_items (sale_id, product_id, qty, unit_price, line_total) VALUES (${saleId}, ${item.id}, ${item.qty}, ${item.price}, ${lineTotal})`);
                // Control d'Stock: Restar unitats
                await db.query(`UPDATE products SET stock = stock - ${item.qty} WHERE id = ${item.id}`);
            }
            res.redirect('/vendes');
        }
    } catch (error) { res.status(500).send('Error al crear: ' + error.message); }
});

router.post('/Update', async (req, res) => {
    const { db } = res.locals;
    const { taula, id, ...data } = req.body;
    try {
        if (taula === 'productes') {
            await db.query(`UPDATE products SET name='${data.name.replace(/'/g, "''")}', category='${data.category.replace(/'/g, "''")}', price=${parseFloat(data.price)}, stock=${parseInt(data.stock)}, active=${parseInt(data.active)} WHERE id=${parseInt(id)}`);
            res.redirect('/productes');
        } else if (taula === 'clients') {
            await db.query(`UPDATE customers SET name='${data.name.replace(/'/g, "''")}', email='${data.email.replace(/'/g, "''")}', phone='${data.phone.replace(/'/g, "''")}' WHERE id=${parseInt(id)}`);
            res.redirect('/clients');
        }
    } catch (error) { res.status(500).send('Error al actualizar: ' + error.message); }
});

router.post('/Delete', async (req, res) => {
    const { db } = res.locals;
    const { taula, id } = req.body;
    try {
        const table = taula === 'productes' ? 'products' : 'customers';
        await db.query(`DELETE FROM ${table} WHERE id = ${parseInt(id)}`);
        res.redirect(taula === 'productes' ? '/productes' : '/clients');
    } catch (error) { res.status(500).send('Error al eliminar: ' + error.message); }
});

module.exports = router;
