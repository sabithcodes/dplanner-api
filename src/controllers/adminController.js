const { pool } = require('../config/database');

class AdminController {
  /**
   * Get all users (Admin only)
   */
  async getAllUsers(req, res) {
    try {
      const { role, search, limit = 100, offset = 0 } = req.query;

      let query = 'SELECT id, username, email, mobile, role, preferred_currency, created_at FROM users WHERE 1=1';
      const params = [];

      if (role) {
        query += ' AND role = ?';
        params.push(role);
      }

      if (search) {
        query += ' AND (username LIKE ? OR email LIKE ? OR mobile LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), parseInt(offset));

      const [users] = await pool.query(query, params);

      // Get total count
      let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
      const countParams = [];

      if (role) {
        countQuery += ' AND role = ?';
        countParams.push(role);
      }

      if (search) {
        countQuery += ' AND (username LIKE ? OR email LIKE ? OR mobile LIKE ?)';
        const searchTerm = `%${search}%`;
        countParams.push(searchTerm, searchTerm, searchTerm);
      }

      const [countResult] = await pool.query(countQuery, countParams);

      res.json({
        users,
        total: countResult[0].total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
    } catch (error) {
      console.error('Get all users error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get user details by ID
   */
  async getUserById(req, res) {
    try {
      const userId = req.params.id;

      const [users] = await pool.query(
        'SELECT id, username, email, mobile, role, preferred_currency, created_at FROM users WHERE id = ?',
        [userId]
      );

      if (users.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Get user statistics
      const [budgets] = await pool.query(
        'SELECT COUNT(*) as count FROM budgets WHERE user_id = ?',
        [userId]
      );

      const [expenses] = await pool.query(
        'SELECT COUNT(*) as count, SUM(amount) as total FROM expenses WHERE user_id = ?',
        [userId]
      );

      const [emis] = await pool.query(
        'SELECT COUNT(*) as count FROM emis WHERE user_id = ?',
        [userId]
      );

      const [loans] = await pool.query(
        'SELECT COUNT(*) as count FROM bank_loans WHERE user_id = ?',
        [userId]
      );

      const [debts] = await pool.query(
        'SELECT COUNT(*) as count FROM personal_debts WHERE user_id = ?',
        [userId]
      );

      res.json({
        user: users[0],
        statistics: {
          budgets: budgets[0].count,
          expenses: {
            count: expenses[0].count,
            total: expenses[0].total || 0
          },
          emis: emis[0].count,
          loans: loans[0].count,
          debts: debts[0].count
        }
      });
    } catch (error) {
      console.error('Get user by ID error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Update user role
   */
  async updateUserRole(req, res) {
    try {
      const userId = req.params.id;
      const { role } = req.body;

      if (!['user', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Prevent demoting yourself if you're the only admin
      if (req.user.id === parseInt(userId)) {
        const [admins] = await pool.query(
          'SELECT COUNT(*) as count FROM users WHERE role = ?',
          ['admin']
        );

        if (admins[0].count <= 1 && role === 'user') {
          return res.status(400).json({ error: 'Cannot demote the only admin' });
        }
      }

      await pool.query(
        'UPDATE users SET role = ? WHERE id = ?',
        [role, userId]
      );

      res.json({ message: 'User role updated successfully' });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Delete user (Admin only)
   */
  async deleteUser(req, res) {
    try {
      const userId = req.params.id;

      // Prevent deleting yourself
      if (req.user.id === parseInt(userId)) {
        return res.status(400).json({ error: 'Cannot delete your own account' });
      }

      // Prevent deleting the only admin
      const [user] = await pool.query('SELECT role FROM users WHERE id = ?', [userId]);
      
      if (user.length > 0 && user[0].role === 'admin') {
        const [admins] = await pool.query(
          'SELECT COUNT(*) as count FROM users WHERE role = ?',
          ['admin']
        );

        if (admins[0].count <= 1) {
          return res.status(400).json({ error: 'Cannot delete the only admin' });
        }
      }

      const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ message: 'User deleted successfully' });
    } catch (error) {
      console.error('Delete user error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get system statistics
   */
  async getSystemStatistics(req, res) {
    try {
      // User counts
      const [users] = await pool.query(
        'SELECT COUNT(*) as total, role FROM users GROUP BY role'
      );

      const userStats = {
        total: 0,
        admins: 0,
        users: 0
      };

      users.forEach(u => {
        userStats.total += u.total;
        if (u.role === 'admin') userStats.admins = u.total;
        if (u.role === 'user') userStats.users = u.total;
      });

      // Total budgets
      const [budgets] = await pool.query('SELECT COUNT(*) as count FROM budgets');

      // Total expenses
      const [expenses] = await pool.query(
        'SELECT COUNT(*) as count, SUM(amount) as total FROM expenses'
      );

      // Total EMIs
      const [emis] = await pool.query('SELECT COUNT(*) as count FROM emis');

      // Total loans
      const [loans] = await pool.query('SELECT COUNT(*) as count FROM bank_loans');

      // Total debts
      const [debts] = await pool.query('SELECT COUNT(*) as count FROM personal_debts');

      // Recent user registrations (last 30 days)
      const [recentUsers] = await pool.query(
        'SELECT COUNT(*) as count FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
      );

      res.json({
        users: userStats,
        budgets: budgets[0].count,
        expenses: {
          count: expenses[0].count,
          total: expenses[0].total || 0
        },
        emis: emis[0].count,
        loans: loans[0].count,
        debts: debts[0].count,
        recentUsers: recentUsers[0].count
      });
    } catch (error) {
      console.error('Get system statistics error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get user activity report
   */
  async getUserActivityReport(req, res) {
    try {
      const { startDate, endDate } = req.query;

      let query = `
        SELECT 
          u.id,
          u.username,
          u.email,
          u.role,
          COUNT(DISTINCT b.id) as budgets,
          COUNT(DISTINCT e.id) as expenses,
          COUNT(DISTINCT em.id) as emis,
          COUNT(DISTINCT l.id) as loans,
          COUNT(DISTINCT d.id) as debts
        FROM users u
        LEFT JOIN budgets b ON u.id = b.user_id
        LEFT JOIN expenses e ON u.id = e.user_id
        LEFT JOIN emis em ON u.id = em.user_id
        LEFT JOIN bank_loans l ON u.id = l.user_id
        LEFT JOIN personal_debts d ON u.id = d.user_id
      `;

      const params = [];

      if (startDate && endDate) {
        query += `
          WHERE (
            b.created_at BETWEEN ? AND ? OR
            e.created_at BETWEEN ? AND ? OR
            em.created_at BETWEEN ? AND ? OR
            l.created_at BETWEEN ? AND ? OR
            d.created_at BETWEEN ? AND ?
          )
        `;
        params.push(startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate);
      }

      query += ' GROUP BY u.id ORDER BY (budgets + expenses + emis + loans + debts) DESC';

      const [report] = await pool.query(query, params);

      res.json({ report });
    } catch (error) {
      console.error('Get user activity report error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
}

module.exports = new AdminController();
