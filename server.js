const express = require('express');
const MYSQL = require('mysql2');
const app = express();
app.use(express.json());
const db = MYSQL.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'crud_task' 
});
db.connect((err) => {
    if (err) {
        throw err;
        console .log('connect to MYQSL database');
    }
    } )
    app.post('/register', (req, res) => {
    const { FIRSTNAME, LASTNAME, email, password } = req.body;
    const insertsql = 'INSERT INTO users (FIRSTNAME, LASTNAME, email, password) VALUES (FIRSTNAME, LASTNAME, email , password)';



})

db.query(inssql),(error,result => {
    if (error) {
        console.error('Error');


    return result.status(500).json({message: ' database error' });

    }else{
        res.json({ message: 'User registered successfully' });

    }
});


    app.listen(3000, () => {
        console.log('server is running on port 3000');
        console.log('Register at: http://localhost:3000/register');
    });