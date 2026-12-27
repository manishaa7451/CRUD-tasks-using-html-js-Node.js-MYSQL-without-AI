const express = require('express');
const mysql = require('mysql2');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
    res.status(204).end();
});

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'crud_task'
});

db.connect((error) => {
    if (error) {
        console.error('Could not connect to MySQL database:', error.message);
        return;
    }

    console.log('Connected to MySQL database');
});

app.get('/api/users', (req, res) => {
    const selectSql = 'SELECT id, FIRSTNAME, LASTNAME, email FROM users ORDER BY id DESC';

    db.query(selectSql, (error, users) => {
        if (error) {
            console.error('Database error:', error.message);
            return res.status(500).json({ message: 'Could not retrieve users' });
        }

        return res.json(users);
    });
});

app.post('/register', (req, res) => {
    const { firstname, lastname, email, password } = req.body;

    if (!firstname || !lastname || !email || !password) {
        return res.status(400).json({ message: 'All fields are required' });
    }

    const insertSql = 'INSERT INTO users (FIRSTNAME, LASTNAME, email, password) VALUES (?, ?, ?, ?)';

    db.query(insertSql, [firstname, lastname, email, password], (error) => {
        if (error) {
            console.error('Database error:', error.message);
            return res.status(500).json({ message: 'Database error' });
        }

        return res.status(201).json({ message: 'User registered successfully' });
    });
});

app.listen(3000, () => {
    console.log('Server is running at http://localhost:3000');
});