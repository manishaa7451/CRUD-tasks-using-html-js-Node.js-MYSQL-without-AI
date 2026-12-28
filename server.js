const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const { randomBytes, scrypt } = require('node:crypto');
const { promisify } = require('node:util');

const app = express();
const port = Number(process.env.PORT) || 3000;
const allowedOrigins = new Set([
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    ...(process.env.CORS_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean)
]);
const scryptAsync = promisify(scrypt);
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'crud_task',
    waitForConnections: true,
    connectionLimit: 10
});

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
    }
}));
app.use(express.json({ limit: '16kb' }));

function validateUser(input, passwordRequired) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return { error: 'Request must contain user details' };
    }

    const firstname = typeof input.firstname === 'string' ? input.firstname.trim() : '';
    const lastname = typeof input.lastname === 'string' ? input.lastname.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!firstname || !lastname || !email || (passwordRequired && !password)) {
        return { error: 'First name, last name, email, and password are required' };
    }
    if (firstname.length > 100 || lastname.length > 100) {
        return { error: 'Names must be 100 characters or fewer' };
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: 'Enter a valid email address' };
    }
    if ((passwordRequired || password) && (password.length < 8 || password.length > 128)) {
        return { error: 'Password must be between 8 and 128 characters' };
    }

    return { firstname, lastname, email, password: password || null };
}

async function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');
    const hash = await scryptAsync(password, salt, 64);
    return `scrypt$${salt}$${Buffer.from(hash).toString('hex')}`;
}

function handleDatabaseError(error, res, fallbackMessage) {
    console.error('Database error:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'An account with this email already exists' });
    }
    return res.status(500).json({ message: fallbackMessage });
}

app.get('/api/users', async (req, res) => {
    try {
        const [users] = await pool.execute(
            'SELECT id, FIRSTNAME AS firstname, LASTNAME AS lastname, email FROM users ORDER BY id DESC'
        );
        return res.json(users);
    } catch (error) {
        return handleDatabaseError(error, res, 'Could not retrieve users');
    }
});

app.post('/api/users', async (req, res) => {
    const user = validateUser(req.body, true);
    if (user.error) {
        return res.status(400).json({ message: user.error });
    }

    try {
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE email = ? LIMIT 1',
            [user.email]
        );
        if (existingUsers.length > 0) {
            return res.status(409).json({ message: 'An account with this email already exists' });
        }

        const passwordHash = await hashPassword(user.password);
        const [result] = await pool.execute(
            'INSERT INTO users (FIRSTNAME, LASTNAME, email, password) VALUES (?, ?, ?, ?)',
            [user.firstname, user.lastname, user.email, passwordHash]
        );
        return res.status(201).json({
            id: result.insertId,
            firstname: user.firstname,
            lastname: user.lastname,
            email: user.email
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Could not register user');
    }
});

app.put('/api/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'User ID must be a positive integer' });
    }

    const user = validateUser(req.body, false);
    if (user.error) {
        return res.status(400).json({ message: user.error });
    }

    try {
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
            [user.email, id]
        );
        if (existingUsers.length > 0) {
            return res.status(409).json({ message: 'An account with this email already exists' });
        }

        const values = [user.firstname, user.lastname, user.email];
        let updateSql = 'UPDATE users SET FIRSTNAME = ?, LASTNAME = ?, email = ?';
        if (user.password) {
            updateSql += ', password = ?';
            values.push(await hashPassword(user.password));
        }
        updateSql += ' WHERE id = ?';
        values.push(id);

        const [result] = await pool.execute(updateSql, values);
        if (result.affectedRows === 0) {
            const [matches] = await pool.execute('SELECT id FROM users WHERE id = ?', [id]);
            if (matches.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }
        }
        return res.json({ message: 'User updated successfully' });
    } catch (error) {
        return handleDatabaseError(error, res, 'Could not update user');
    }
});

app.delete('/api/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'User ID must be a positive integer' });
    }

    try {
        const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        return res.json({ message: 'User deleted successfully' });
    } catch (error) {
        return handleDatabaseError(error, res, 'Could not delete user');
    }
});

app.use('/api', (req, res) => {
    res.status(404).json({ message: 'API route not found' });
});

app.use(express.static(__dirname));

app.use((error, req, res, next) => {
    console.error('Request error:', error.message);
    if (error.message === 'Origin not allowed by CORS') {
        return res.status(403).json({ message: 'Origin not allowed' });
    }
    const status = error.status || 500;
    return res.status(status).json({
        message: status === 400 ? 'Request body must be valid JSON' : 'Unexpected server error'
    });
});

async function startServer() {
    await pool.execute(`
        CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            FIRSTNAME VARCHAR(100) NOT NULL,
            LASTNAME VARCHAR(100) NOT NULL,
            email VARCHAR(254) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    app.listen(port, () => {
        console.log(`Server is running at http://localhost:${port}`);
    });
}

startServer().catch(async (error) => {
    console.error('Could not start the server:', error.message || error.code || String(error));
    console.error('Check that MySQL is running and the crud_task database exists.');
    await pool.end();
    process.exitCode = 1;
});