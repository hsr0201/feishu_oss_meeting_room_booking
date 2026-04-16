const mysql = require('mysql2/promise');
const path = require('path');
const config = require(path.join(__dirname, 'config'));

const pool = mysql.createPool(config.database);

module.exports = pool;
