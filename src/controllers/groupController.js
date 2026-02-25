const { pool } = require('../config/database');

// Create a new group
exports.createGroup = async (req, res) => {
  try {
    const { name, description, currency, inviteEmails } = req.body;
    const userId = req.user.id;

    if (!name) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    // Create the group
    const [result] = await pool.query(
      'INSERT INTO groups_table (name, description, created_by, currency) VALUES (?, ?, ?, ?)',
      [name, description || null, userId, currency || 'INR']
    );

    const groupId = result.insertId;

    // Add creator as admin member
    await pool.query(
      'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)',
      [groupId, userId, 'admin']
    );

    // Send invitations if emails provided
    if (inviteEmails && Array.isArray(inviteEmails) && inviteEmails.length > 0) {
      for (const email of inviteEmails) {
        // Check if user exists
        const [users] = await pool.query(
          'SELECT id FROM users WHERE email = ?',
          [email.trim()]
        );

        const invitedUserId = users.length > 0 ? users[0].id : null;

        await pool.query(
          'INSERT INTO group_invitations (group_id, invited_by, invited_user_email, invited_user_id) VALUES (?, ?, ?, ?)',
          [groupId, userId, email.trim(), invitedUserId]
        );
      }
    }

    res.status(201).json({
      message: 'Group created successfully',
      groupId,
      name,
      invitationsSent: inviteEmails?.length || 0
    });
  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
};

// Get all groups for the user
exports.getUserGroups = async (req, res) => {
  try {
    const userId = req.user.id;
    const { month, year } = req.query;

    let query = '';
    let params = [];

    if (month !== undefined && year !== undefined) {
      // Filter expenses by month and year
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, parseInt(month) + 1, 0, 23, 59, 59);
      
      query = `SELECT 
        g.id, 
        g.name, 
        g.description, 
        g.currency,
        g.created_by,
        g.created_at,
        gm.role,
        u.username AS creator_name,
        COUNT(DISTINCT gm2.id) AS member_count,
        COUNT(DISTINCT CASE WHEN ge.date BETWEEN ? AND ? THEN ge.id END) AS expense_count,
        COALESCE(SUM(CASE WHEN ge.date BETWEEN ? AND ? THEN ge.total_amount ELSE 0 END), 0) AS total_spent,
        COALESCE(SUM(CASE WHEN ge.date BETWEEN ? AND ? THEN ge.total_amount_alt ELSE 0 END), 0) AS total_spent_alt
      FROM groups_table g
      INNER JOIN group_members gm ON g.id = gm.group_id
      LEFT JOIN users u ON g.created_by = u.id
      LEFT JOIN group_members gm2 ON g.id = gm2.group_id
      LEFT JOIN group_expenses ge ON g.id = ge.group_id
      WHERE gm.user_id = ?
      GROUP BY g.id, g.name, g.description, g.currency, g.created_by, g.created_at, gm.role, u.username
      ORDER BY g.created_at DESC`;
      
      params = [startDate, endDate, startDate, endDate, startDate, endDate, userId];
    } else {
      // No date filter - show all time totals
      query = `SELECT 
        g.id, 
        g.name, 
        g.description, 
        g.currency,
        g.created_by,
        g.created_at,
        gm.role,
        u.username AS creator_name,
        COUNT(DISTINCT gm2.id) AS member_count,
        COUNT(DISTINCT ge.id) AS expense_count,
        COALESCE(SUM(ge.total_amount), 0) AS total_spent,
        COALESCE(SUM(ge.total_amount_alt), 0) AS total_spent_alt
      FROM groups_table g
      INNER JOIN group_members gm ON g.id = gm.group_id
      LEFT JOIN users u ON g.created_by = u.id
      LEFT JOIN group_members gm2 ON g.id = gm2.group_id
      LEFT JOIN group_expenses ge ON g.id = ge.group_id
      WHERE gm.user_id = ?
      GROUP BY g.id, g.name, g.description, g.currency, g.created_by, g.created_at, gm.role, u.username
      ORDER BY g.created_at DESC`;
      
      params = [userId];
    }

    const [groups] = await pool.query(query, params);

    res.json(groups);
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
};

// Get group details
exports.getGroupDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if user is a member
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Get group info
    const [groups] = await pool.query(
      `SELECT g.*, u.username AS creator_name 
       FROM groups_table g 
       LEFT JOIN users u ON g.created_by = u.id 
       WHERE g.id = ?`,
      [id]
    );

    if (groups.length === 0) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Get members
    const [members] = await pool.query(
      `SELECT gm.id, gm.user_id, gm.role, gm.joined_at, u.username, u.email
       FROM group_members gm
       INNER JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = ?
       ORDER BY gm.role DESC, gm.joined_at ASC`,
      [id]
    );

    // Get recent expenses with split information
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
      ORDER BY ge.date DESC, ge.created_at DESC
      LIMIT 20`,
      [id]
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

    res.json({
      ...groups[0],
      members,
      expenses,
      userRole: membership[0].role
    });
  } catch (error) {
    console.error('Get group details error:', error);
    res.status(500).json({ error: 'Failed to fetch group details' });
  }
};

// Update group
exports.updateGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, currency } = req.body;
    const userId = req.user.id;

    // Check if user is admin
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    if (membership.length === 0 || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can update group details' });
    }

    await pool.query(
      'UPDATE groups_table SET name = ?, description = ?, currency = ? WHERE id = ?',
      [name, description, currency, id]
    );

    res.json({ message: 'Group updated successfully' });
  } catch (error) {
    console.error('Update group error:', error);
    res.status(500).json({ error: 'Failed to update group' });
  }
};

// Delete group
exports.deleteGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if user is admin
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    if (membership.length === 0 || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can delete the group' });
    }

    await pool.query('DELETE FROM groups_table WHERE id = ?', [id]);

    res.json({ message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Delete group error:', error);
    res.status(500).json({ error: 'Failed to delete group' });
  }
};

// Leave group
exports.leaveGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if user is a member
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    if (membership.length === 0) {
      return res.status(404).json({ error: 'You are not a member of this group' });
    }

    // Check if user is the only admin
    if (membership[0].role === 'admin') {
      const [admins] = await pool.query(
        'SELECT COUNT(*) as count FROM group_members WHERE group_id = ? AND role = ?',
        [id, 'admin']
      );

      if (admins[0].count === 1) {
        return res.status(400).json({ 
          error: 'You are the only admin. Please assign another admin before leaving or delete the group.' 
        });
      }
    }

    await pool.query(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    res.json({ message: 'Left group successfully' });
  } catch (error) {
    console.error('Leave group error:', error);
    res.status(500).json({ error: 'Failed to leave group' });
  }
};

// Remove member (admin only)
exports.removeMember = async (req, res) => {
  try {
    const { id, memberId } = req.params;
    const userId = req.user.id;

    // Check if requester is admin
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, userId]
    );

    if (membership.length === 0 || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can remove members' });
    }

    // Don't allow removing yourself
    if (parseInt(memberId) === userId) {
      return res.status(400).json({ error: 'Use leave group instead' });
    }

    await pool.query(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [id, memberId]
    );

    res.json({ message: 'Member removed successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Failed to remove member' });
  }
};
