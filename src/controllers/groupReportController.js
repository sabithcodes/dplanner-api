const { pool } = require('../config/database');

// Get comprehensive group report
exports.getGroupReport = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;
    const { month, year } = req.query;

    // Check if user is a member
    const [membership] = await pool.query(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Build date filter if month and year are provided
    let dateFilter = '';
    let dateParams = [];
    if (month !== undefined && year !== undefined) {
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, parseInt(month) + 1, 0, 23, 59, 59);
      dateFilter = 'AND date BETWEEN ? AND ?';
      dateParams = [startDate, endDate];
    }

    // Get group summary
    const [groupInfo] = await pool.query(
      `SELECT g.*, u.username AS creator_name
       FROM groups_table g
       LEFT JOIN users u ON g.created_by = u.id
       WHERE g.id = ?`,
      [groupId]
    );

    // Get total expenses
    const [totalStats] = await pool.query(
      `SELECT 
        COUNT(*) AS total_expenses,
        COALESCE(SUM(total_amount), 0) AS total_spent,
        COALESCE(SUM(total_amount_alt), 0) AS total_spent_alt,
        COUNT(DISTINCT paid_by) AS contributors_count
       FROM group_expenses
       WHERE group_id = ? ${dateFilter}`,
      [groupId, ...dateParams]
    );

    // Get member contributions
    const [memberContributions] = await pool.query(
      `SELECT 
        u.id,
        u.username,
        u.email,
        COUNT(ge.id) AS expenses_paid,
        COALESCE(SUM(ge.total_amount), 0) AS total_paid,
        COALESCE(SUM(ge.total_amount_alt), 0) AS total_paid_alt
       FROM users u
       INNER JOIN group_members gm ON u.id = gm.user_id
       LEFT JOIN group_expenses ge ON u.id = ge.paid_by AND ge.group_id = ? ${dateFilter}
       WHERE gm.group_id = ?
       GROUP BY u.id, u.username, u.email
       ORDER BY total_paid DESC`,
      [groupId, ...dateParams, groupId]
    );

    // Get member splits (what each member owes)
    const [memberSplits] = await pool.query(
      `SELECT 
        u.id,
        u.username,
        COUNT(es.id) AS total_splits,
        COALESCE(SUM(es.split_amount), 0) AS total_owed,
        COALESCE(SUM(es.split_amount_alt), 0) AS total_owed_alt,
        COUNT(CASE WHEN es.is_settled = TRUE THEN 1 END) AS settled_count,
        COUNT(CASE WHEN es.is_settled = FALSE THEN 1 END) AS pending_count,
        COALESCE(SUM(CASE WHEN es.is_settled = FALSE THEN es.split_amount ELSE 0 END), 0) AS pending_amount
       FROM users u
       INNER JOIN group_members gm ON u.id = gm.user_id
       LEFT JOIN expense_splits es ON u.id = es.user_id
       LEFT JOIN group_expenses ge ON es.group_expense_id = ge.id AND ge.group_id = ? ${dateFilter}
       WHERE gm.group_id = ?
       GROUP BY u.id, u.username
       ORDER BY total_owed DESC`,
      [groupId, ...dateParams, groupId]
    );

    // Get category breakdown
    const [categoryBreakdown] = await pool.query(
      `SELECT 
        category,
        COUNT(*) AS expense_count,
        COALESCE(SUM(total_amount), 0) AS total_amount,
        COALESCE(SUM(total_amount_alt), 0) AS total_amount_alt
       FROM group_expenses
       WHERE group_id = ? ${dateFilter}
       GROUP BY category
       ORDER BY total_amount DESC`,
      [groupId, ...dateParams]
    );

    // Get monthly trend
    let monthlyTrendQuery = '';
    let monthlyTrendParams = [];
    
    if (month !== undefined && year !== undefined) {
      // If filtering by specific month/year, show that month plus previous 5 months
      const startDate = new Date(year, month - 5, 1);
      const endDate = new Date(year, parseInt(month) + 1, 0, 23, 59, 59);
      monthlyTrendQuery = `SELECT 
        DATE_FORMAT(date, '%Y-%m') AS month,
        COUNT(*) AS expense_count,
        COALESCE(SUM(total_amount), 0) AS total_amount,
        COALESCE(SUM(total_amount_alt), 0) AS total_amount_alt
       FROM group_expenses
       WHERE group_id = ? AND date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(date, '%Y-%m')
       ORDER BY month DESC`;
      monthlyTrendParams = [groupId, startDate, endDate];
    } else {
      // Show last 6 months from current date
      monthlyTrendQuery = `SELECT 
        DATE_FORMAT(date, '%Y-%m') AS month,
        COUNT(*) AS expense_count,
        COALESCE(SUM(total_amount), 0) AS total_amount,
        COALESCE(SUM(total_amount_alt), 0) AS total_amount_alt
       FROM group_expenses
       WHERE group_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(date, '%Y-%m')
       ORDER BY month DESC`;
      monthlyTrendParams = [groupId];
    }
    
    const [monthlyTrend] = await pool.query(monthlyTrendQuery, monthlyTrendParams);

    // Calculate balances (who owes whom)
    const balances = memberContributions.map(contributor => {
      const split = memberSplits.find(s => s.id === contributor.id);
      return {
        user_id: contributor.id,
        username: contributor.username,
        total_paid: parseFloat(contributor.total_paid),
        total_owed: split ? parseFloat(split.total_owed) : 0,
        balance: parseFloat(contributor.total_paid) - (split ? parseFloat(split.total_owed) : 0),
        pending_settlements: split ? split.pending_count : 0,
        pending_amount: split ? parseFloat(split.pending_amount) : 0
      };
    });

    res.json({
      group: groupInfo[0],
      summary: {
        ...totalStats[0],
        member_count: memberContributions.length
      },
      memberContributions,
      memberSplits,
      balances,
      categoryBreakdown,
      monthlyTrend
    });
  } catch (error) {
    console.error('Get group report error:', error);
    res.status(500).json({ error: 'Failed to generate group report' });
  }
};

// Get member balance details
exports.getMemberBalance = async (req, res) => {
  try {
    const { groupId, memberId } = req.params;
    const userId = req.user.id;

    // Check if requester is a member
    const [membership] = await pool.query(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Get member info
    const [memberInfo] = await pool.query(
      'SELECT u.id, u.username, u.email FROM users u WHERE u.id = ?',
      [memberId]
    );

    if (memberInfo.length === 0) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Get expenses paid by member
    const [expensesPaid] = await pool.query(
      `SELECT ge.*, COUNT(es.id) AS split_count
       FROM group_expenses ge
       LEFT JOIN expense_splits es ON ge.id = es.group_expense_id
       WHERE ge.group_id = ? AND ge.paid_by = ?
       GROUP BY ge.id
       ORDER BY ge.date DESC`,
      [groupId, memberId]
    );

    // Get member's splits
    const [memberSplits] = await pool.query(
      `SELECT es.*, ge.title, ge.date, u.username AS paid_by_name
       FROM expense_splits es
       INNER JOIN group_expenses ge ON es.group_expense_id = ge.id
       LEFT JOIN users u ON ge.paid_by = u.id
       WHERE ge.group_id = ? AND es.user_id = ?
       ORDER BY ge.date DESC`,
      [groupId, memberId]
    );

    // Calculate totals
    const totalPaid = expensesPaid.reduce((sum, e) => sum + parseFloat(e.total_amount), 0);
    const totalOwed = memberSplits.reduce((sum, s) => sum + parseFloat(s.split_amount), 0);
    const totalSettled = memberSplits.filter(s => s.is_settled).reduce((sum, s) => sum + parseFloat(s.split_amount), 0);
    const totalPending = memberSplits.filter(s => !s.is_settled).reduce((sum, s) => sum + parseFloat(s.split_amount), 0);

    res.json({
      member: memberInfo[0],
      summary: {
        total_paid: totalPaid,
        total_owed: totalOwed,
        balance: totalPaid - totalOwed,
        total_settled: totalSettled,
        total_pending: totalPending,
        expenses_paid_count: expensesPaid.length,
        splits_count: memberSplits.length
      },
      expensesPaid,
      splits: memberSplits
    });
  } catch (error) {
    console.error('Get member balance error:', error);
    res.status(500).json({ error: 'Failed to get member balance' });
  }
};

// Export group report as summary
exports.getGroupSummary = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    // Check if user is a member
    const [membership] = await pool.query(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Get simplified summary
    const [summary] = await pool.query(
      `SELECT 
        g.name,
        g.currency,
        COUNT(DISTINCT gm.id) AS members,
        COUNT(DISTINCT ge.id) AS total_expenses,
        COALESCE(SUM(ge.total_amount), 0) AS total_spent,
        COUNT(DISTINCT es.id) AS total_splits,
        COUNT(DISTINCT CASE WHEN es.is_settled = FALSE THEN es.id END) AS pending_settlements
       FROM groups_table g
       LEFT JOIN group_members gm ON g.id = gm.group_id
       LEFT JOIN group_expenses ge ON g.id = ge.group_id
       LEFT JOIN expense_splits es ON ge.id = es.group_expense_id
       WHERE g.id = ?
       GROUP BY g.id, g.name, g.currency`,
      [groupId]
    );

    res.json(summary[0] || {});
  } catch (error) {
    console.error('Get group summary error:', error);
    res.status(500).json({ error: 'Failed to get group summary' });
  }
};
