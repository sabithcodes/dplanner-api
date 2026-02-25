const bcrypt = require('bcryptjs');
const { pool } = require('./src/config/database');

async function createAdminUser() {
  try {
    console.log('Creating admin user...');

    const username = 'admin';
    const email = 'admin@dsaver.com';
    const mobile = '1234567890';
    const password = 'admin123';
    const role = 'admin';

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    console.log('Password hashed successfully');

    // Check if admin already exists
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (existing.length > 0) {
      console.log('Admin user already exists. Updating password...');
      await pool.query(
        'UPDATE users SET password = ?, email = ?, mobile = ?, role = ? WHERE username = ?',
        [hashedPassword, email, mobile, role, username]
      );
      console.log('Admin user updated successfully!');
    } else {
      console.log('Inserting new admin user...');
      await pool.query(
        `INSERT INTO users (username, email, mobile, password, role, preferred_currency)
         VALUES (?, ?, ?, ?, ?, 'INR')`,
        [username, email, mobile, hashedPassword, role]
      );
      console.log('Admin user created successfully!');
    }

    console.log('\nAdmin Credentials:');
    console.log('Username: admin');
    console.log('Password: admin123');
    console.log('\nYou can now login with these credentials.');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  }
}

createAdminUser();
