const { pool } = require('../config/database');

// Create group expense with splits
exports.createGroupExpense = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { 
      groupId, 
      title, 
      description, 
      totalAmount, 
      totalAmountAlt,
      currency, 
      category, 
      paymentMethod, 
      date,
      splitWith // Array of user IDs to split with
    } = req.body;
    
    const userId = req.user.id;

    if (!groupId || !title || !totalAmount || !splitWith || splitWith.length === 0) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Start transaction
    await connection.beginTransaction();

    // Check if user is a member
    const [membership] = await connection.execute(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0) {
      await connection.rollback();
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Verify all split members are in the group
    const placeholders = splitWith.map(() => '?').join(',');
    const [validMembers] = await connection.execute(
      `SELECT user_id FROM group_members WHERE group_id = ? AND user_id IN (${placeholders})`,
      [groupId, ...splitWith]
    );

    if (validMembers.length !== splitWith.length) {
      await connection.rollback();
      return res.status(400).json({ error: 'One or more split members are not in the group' });
    }

    // Create group expense
    const [expenseResult] = await connection.execute(
      `INSERT INTO group_expenses 
       (group_id, title, description, total_amount, total_amount_alt, currency, category, payment_method, paid_by, date) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [groupId, title, description || null, totalAmount, totalAmountAlt || 0, currency, category, paymentMethod, userId, date]
    );

    const groupExpenseId = expenseResult.insertId;

    // Calculate split amount
    const splitAmount = parseFloat(totalAmount) / splitWith.length;
    const splitAmountAlt = parseFloat(totalAmountAlt || 0) / splitWith.length;

    // Create expense splits for each member
    const splitInserts = splitWith.map(memberId => [
      groupExpenseId,
      memberId,
      splitAmount.toFixed(2),
      splitAmountAlt.toFixed(2)
    ]);

    await connection.query(
      'INSERT INTO expense_splits (group_expense_id, user_id, split_amount, split_amount_alt) VALUES ?',
      [splitInserts]
    );

    // Add to individual member's expenses
    for (const memberId of splitWith) {
      await connection.execute(
        `INSERT INTO expenses 
         (user_id, title, amount, amount_alt, currency, category, description, payment_method, date, is_group_expense, group_expense_id) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          memberId, 
          `${title} (Group)`, 
          splitAmount.toFixed(2), 
          splitAmountAlt.toFixed(2),
          currency, 
          category, 
          description || `Split from ${title}`, 
          paymentMethod, 
          date,
          true,
          groupExpenseId
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      message: 'Group expense created and split successfully',
      groupExpenseId,
      splitAmount: splitAmount.toFixed(2),
      membersAffected: splitWith.length
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create group expense error:', error);
    res.status(500).json({ error: 'Failed to create group expense' });
  } finally {
    connection.release();
  }
};

// Get group expenses
exports.getGroupExpenses = async (req, res) => {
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

    const [expenses] = await pool.query(
      `SELECT 
        ge.*,
        u.username AS paid_by_name,
        COUNT(es.id) AS split_count
      FROM group_expenses ge
      LEFT JOIN users u ON ge.paid_by = u.id
      LEFT JOIN expense_splits es ON ge.id = es.group_expense_id
      WHERE ge.group_id = ?
      GROUP BY ge.id
      ORDER BY ge.date DESC, ge.created_at DESC`,
      [groupId]
    );

    // Get splits for each expense
    for (const expense of expenses) {
      const [splits] = await pool.query(
        `SELECT es.*, u.username, u.email
         FROM expense_splits es
         INNER JOIN users u ON es.user_id = u.id
         WHERE es.group_expense_id = ?
         ORDER BY u.username`,
        [expense.id]
      );
      expense.splits = splits;
    }

    res.json(expenses);
  } catch (error) {
    console.error('Get group expenses error:', error);
    res.status(500).json({ error: 'Failed to fetch group expenses' });
  }
};

// Get user's split expenses in a group
exports.getUserSplitExpenses = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    const [splits] = await pool.query(
      `SELECT 
        es.*,
        ge.title,
        ge.description,
        ge.category,
        ge.date,
        ge.total_amount,
        u.username AS paid_by_name
      FROM expense_splits es
      INNER JOIN group_expenses ge ON es.group_expense_id = ge.id
      LEFT JOIN users u ON ge.paid_by = u.id
      WHERE ge.group_id = ? AND es.user_id = ?
      ORDER BY ge.date DESC`,
      [groupId, userId]
    );

    res.json(splits);
  } catch (error) {
    console.error('Get user split expenses error:', error);
    res.status(500).json({ error: 'Failed to fetch split expenses' });
  }
};

// Mark split as settled
exports.settleSplit = async (req, res) => {
  try {
    const { splitId } = req.params;
    const userId = req.user.id;

    // Verify split belongs to user
    const [splits] = await pool.query(
      'SELECT user_id FROM expense_splits WHERE id = ?',
      [splitId]
    );

    if (splits.length === 0) {
      return res.status(404).json({ error: 'Split not found' });
    }

    if (splits[0].user_id !== userId) {
      return res.status(403).json({ error: 'You can only settle your own splits' });
    }

    await pool.query(
      'UPDATE expense_splits SET is_settled = TRUE, settled_at = NOW() WHERE id = ?',
      [splitId]
    );

    res.json({ message: 'Split marked as settled' });
  } catch (error) {
    console.error('Settle split error:', error);
    res.status(500).json({ error: 'Failed to settle split' });
  }
};

// Delete group expense (admin or creator only)
exports.deleteGroupExpense = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { expenseId } = req.params;
    const userId = req.user.id;

    await connection.beginTransaction();

    // Get expense details
    const [expenses] = await connection.query(
      'SELECT group_id, paid_by FROM group_expenses WHERE id = ?',
      [expenseId]
    );

    if (expenses.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Expense not found' });
    }

    const { group_id, paid_by } = expenses[0];

    // Check if user is admin or expense creator
    const [membership] = await connection.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, userId]
    );

    if (membership.length === 0 || (membership[0].role !== 'admin' && paid_by !== userId)) {
      await connection.rollback();
      return res.status(403).json({ error: 'Only admins or expense creator can delete this expense' });
    }

    // Delete individual expenses created for members
    await connection.query(
      'DELETE FROM expenses WHERE group_expense_id = ?',
      [expenseId]
    );

    // Delete expense splits
    await connection.query(
      'DELETE FROM expense_splits WHERE group_expense_id = ?',
      [expenseId]
    );

    // Delete group expense
    await connection.query(
      'DELETE FROM group_expenses WHERE id = ?',
      [expenseId]
    );

    await connection.commit();

    res.json({ message: 'Group expense deleted successfully' });
  } catch (error) {
    await connection.rollback();
    console.error('Delete group expense error:', error);
    res.status(500).json({ error: 'Failed to delete group expense' });
  } finally {
    connection.release();
  }
};
