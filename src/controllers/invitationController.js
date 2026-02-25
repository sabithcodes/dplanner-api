const { pool } = require('../config/database');

// Send group invitation
exports.sendInvitation = async (req, res) => {
  try {
    const { groupId, email } = req.body;
    const userId = req.user.id;

    if (!groupId || !email) {
      return res.status(400).json({ error: 'Group ID and email are required' });
    }

    // Check if user is a member of the group
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this group' });
    }

    // Check if email is already a member
    const [existingMember] = await pool.query(
      `SELECT gm.id FROM group_members gm
       INNER JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = ? AND u.email = ?`,
      [groupId, email.trim()]
    );

    if (existingMember.length > 0) {
      return res.status(400).json({ error: 'User is already a member of this group' });
    }

    // Check for pending invitation
    const [pendingInvite] = await pool.query(
      'SELECT id FROM group_invitations WHERE group_id = ? AND invited_user_email = ? AND status = ?',
      [groupId, email.trim(), 'pending']
    );

    if (pendingInvite.length > 0) {
      return res.status(400).json({ error: 'Invitation already sent to this email' });
    }

    // Find user by email
    const [users] = await pool.query(
      'SELECT id FROM users WHERE email = ?',
      [email.trim()]
    );

    const invitedUserId = users.length > 0 ? users[0].id : null;

    // Create invitation
    await pool.query(
      'INSERT INTO group_invitations (group_id, invited_by, invited_user_email, invited_user_id) VALUES (?, ?, ?, ?)',
      [groupId, userId, email.trim(), invitedUserId]
    );

    res.status(201).json({ 
      message: 'Invitation sent successfully',
      userFound: users.length > 0
    });
  } catch (error) {
    console.error('Send invitation error:', error);
    res.status(500).json({ error: 'Failed to send invitation' });
  }
};

// Get user's pending invitations
exports.getPendingInvitations = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user's email from database
    const [users] = await pool.query(
      'SELECT email FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userEmail = users[0].email;

    const [invitations] = await pool.query(
      `SELECT 
        gi.id,
        gi.group_id,
        gi.invited_by,
        gi.created_at,
        g.name AS group_name,
        g.description AS group_description,
        g.currency,
        u.username AS invited_by_name,
        COUNT(DISTINCT gm.id) AS member_count
      FROM group_invitations gi
      INNER JOIN groups_table g ON gi.group_id = g.id
      LEFT JOIN users u ON gi.invited_by = u.id
      LEFT JOIN group_members gm ON g.id = gm.group_id
      WHERE gi.status = 'pending' 
        AND (gi.invited_user_id = ? OR gi.invited_user_email = ?)
      GROUP BY gi.id, gi.group_id, gi.invited_by, gi.created_at, g.name, g.description, g.currency, u.username
      ORDER BY gi.created_at DESC`,
      [userId, userEmail]
    );

    res.json(invitations);
  } catch (error) {
    console.error('Get invitations error:', error);
    res.status(500).json({ error: 'Failed to fetch invitations' });
  }
};

// Accept invitation
exports.acceptInvitation = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get user's email from database
    const [users] = await pool.query(
      'SELECT email FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userEmail = users[0].email;

    // Get invitation details
    const [invitations] = await pool.query(
      'SELECT group_id, invited_user_email FROM group_invitations WHERE id = ? AND status = ?',
      [id, 'pending']
    );

    if (invitations.length === 0) {
      return res.status(404).json({ error: 'Invitation not found or already responded' });
    }

    const { group_id, invited_user_email } = invitations[0];

    // Verify invitation is for this user
    if (invited_user_email !== userEmail) {
      return res.status(403).json({ error: 'This invitation is not for you' });
    }

    // Check if already a member
    const [existing] = await pool.query(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, userId]
    );

    if (existing.length > 0) {
      // Update invitation status anyway
      await pool.query(
        'UPDATE group_invitations SET status = ?, responded_at = NOW(), invited_user_id = ? WHERE id = ?',
        ['accepted', userId, id]
      );
      return res.status(400).json({ error: 'You are already a member of this group' });
    }

    // Add user as member
    await pool.query(
      'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)',
      [group_id, userId, 'member']
    );

    // Update invitation status
    await pool.query(
      'UPDATE group_invitations SET status = ?, responded_at = NOW(), invited_user_id = ? WHERE id = ?',
      ['accepted', userId, id]
    );

    res.json({ message: 'Invitation accepted successfully', groupId: group_id });
  } catch (error) {
    console.error('Accept invitation error:', error);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
};

// Reject invitation
exports.rejectInvitation = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get user's email from database
    const [users] = await pool.query(
      'SELECT email FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userEmail = users[0].email;

    // Get invitation details
    const [invitations] = await pool.query(
      'SELECT invited_user_email FROM group_invitations WHERE id = ? AND status = ?',
      [id, 'pending']
    );

    if (invitations.length === 0) {
      return res.status(404).json({ error: 'Invitation not found or already responded' });
    }

    // Verify invitation is for this user
    if (invitations[0].invited_user_email !== userEmail) {
      return res.status(403).json({ error: 'This invitation is not for you' });
    }

    // Update invitation status
    await pool.query(
      'UPDATE group_invitations SET status = ?, responded_at = NOW(), invited_user_id = ? WHERE id = ?',
      ['rejected', userId, id]
    );

    res.json({ message: 'Invitation rejected' });
  } catch (error) {
    console.error('Reject invitation error:', error);
    res.status(500).json({ error: 'Failed to reject invitation' });
  }
};

// Get group's pending invitations (admin only)
exports.getGroupInvitations = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    // Check if user is admin
    const [membership] = await pool.query(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    );

    if (membership.length === 0 || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can view invitations' });
    }

    const [invitations] = await pool.query(
      `SELECT 
        gi.*,
        u.username AS invited_by_name
      FROM group_invitations gi
      LEFT JOIN users u ON gi.invited_by = u.id
      WHERE gi.group_id = ?
      ORDER BY gi.created_at DESC`,
      [groupId]
    );

    res.json(invitations);
  } catch (error) {
    console.error('Get group invitations error:', error);
    res.status(500).json({ error: 'Failed to fetch group invitations' });
  }
};

// Cancel invitation (admin only)
exports.cancelInvitation = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Get invitation and check permissions
    const [invitations] = await pool.query(
      `SELECT gi.group_id, gm.role
       FROM group_invitations gi
       LEFT JOIN group_members gm ON gi.group_id = gm.group_id AND gm.user_id = ?
       WHERE gi.id = ?`,
      [userId, id]
    );

    if (invitations.length === 0) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    if (!invitations[0].role || invitations[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can cancel invitations' });
    }

    await pool.query('DELETE FROM group_invitations WHERE id = ?', [id]);

    res.json({ message: 'Invitation cancelled successfully' });
  } catch (error) {
    console.error('Cancel invitation error:', error);
    res.status(500).json({ error: 'Failed to cancel invitation' });
  }
};
