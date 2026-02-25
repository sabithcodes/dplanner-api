const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function initializeDatabase() {
  let connection;
  try {
    console.log('🚀 Starting database initialization...\n');

    // First, connect without specifying database to create it
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      port: process.env.DB_PORT || 3306
    });

    console.log('✅ Connected to MySQL server\n');

    // Create database if it doesn't exist
    const dbName = process.env.DB_NAME || 'dsaver_db';
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`✅ Database '${dbName}' created/verified\n`);

    // Use the database
    await connection.query(`USE ${dbName}`);

    // Create tables
    console.log('Creating tables...');

    // Users table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        mobile VARCHAR(20) NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('user', 'admin') DEFAULT 'user',
        preferred_currency ENUM('INR', 'AED') DEFAULT 'INR',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_username (username),
        INDEX idx_email (email),
        INDEX idx_role (role)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Users table created');

    // Currency rates table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS currency_rates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        from_currency VARCHAR(3) NOT NULL,
        to_currency VARCHAR(3) NOT NULL,
        rate DECIMAL(10, 4) NOT NULL,
        updated_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_currency_pair (from_currency, to_currency),
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Currency rates table created');

    // Budgets table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS budgets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        category VARCHAR(50) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'INR',
        period ENUM('daily', 'weekly', 'monthly', 'yearly') DEFAULT 'monthly',
        start_date DATE NOT NULL,
        end_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id),
        INDEX idx_category (category)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Budgets table created');

    // Expenses table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS expenses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        title VARCHAR(100) NOT NULL,
        description TEXT,
        amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'INR',
        category VARCHAR(50) NOT NULL,
        payment_method VARCHAR(50),
        date DATE NOT NULL,
        is_recurring BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id),
        INDEX idx_category (category),
        INDEX idx_date (date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Expenses table created');

    // EMIs table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS emis (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        total_amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'INR',
        interest_rate DECIMAL(5, 2) NOT NULL,
        tenure_months INT NOT NULL,
        monthly_emi DECIMAL(15, 2) NOT NULL,
        start_date DATE NOT NULL,
        paid_months INT DEFAULT 0,
        status ENUM('active', 'completed', 'closed') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ EMIs table created');

    // Bank loans table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS bank_loans (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        bank_name VARCHAR(100) NOT NULL,
        loan_type VARCHAR(50) NOT NULL,
        principal_amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'INR',
        interest_rate DECIMAL(5, 2) NOT NULL,
        tenure_months INT NOT NULL,
        monthly_payment DECIMAL(15, 2) NOT NULL,
        start_date DATE NOT NULL,
        paid_months INT DEFAULT 0,
        status ENUM('active', 'completed', 'closed') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Bank loans table created');

    // Personal debts table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS personal_debts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        creditor_name VARCHAR(100) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'INR',
        due_date DATE,
        priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
        paid_amount DECIMAL(15, 2) DEFAULT 0.00,
        notes TEXT,
        status ENUM('pending', 'partial', 'paid') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('  ✓ Personal debts table created');

    console.log('\n✅ All tables created successfully\n');

    // Create default admin user with properly hashed password
    const adminPassword = 'admin123';
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    const insertAdminQuery = `
      INSERT INTO users (username, email, mobile, password, role, preferred_currency)
      VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        email = VALUES(email),
        mobile = VALUES(mobile),
        role = VALUES(role)
    `;

    await connection.query(insertAdminQuery, [
      'admin',
      'admin@dsaver.com',
      '1234567890',
      hashedPassword,
      'admin',
      'INR'
    ]);

    console.log('✅ Default admin user created successfully');
    console.log('   Username: admin');
    console.log('   Password: admin123');
    console.log('   Email: admin@dsaver.com\n');

    // Insert default currency rates
    const currencyRatesQuery = `
      INSERT INTO currency_rates (from_currency, to_currency, rate, updated_by)
      VALUES
        ('AED', 'INR', 22.50, NULL),
        ('INR', 'AED', 0.0444, NULL)
      ON DUPLICATE KEY UPDATE
        rate = VALUES(rate)
    `;

    await connection.query(currencyRatesQuery);
    console.log('✅ Default currency rates set successfully');
    console.log('   AED to INR: 22.50');
    console.log('   INR to AED: 0.0444\n');

    console.log('🎉 Database initialization completed successfully!\n');

  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\n💡 Tip: Check your MySQL credentials in the .env file');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Tip: Make sure MySQL server is running');
    }
    process.exit(1);
  } finally {
    if (connection) await connection.end();
    process.exit(0);
  }
}

// Run initialization
initializeDatabase();
