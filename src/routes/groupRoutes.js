const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const groupController = require('../controllers/groupController');
const invitationController = require('../controllers/invitationController');
const groupExpenseController = require('../controllers/groupExpenseController');
const groupReportController = require('../controllers/groupReportController');

// Invitation routes (must come before /:id routes to avoid conflicts)
router.post('/invitations/send', authenticateToken, invitationController.sendInvitation);
router.get('/invitations/pending', authenticateToken, invitationController.getPendingInvitations);
router.post('/invitations/:id/accept', authenticateToken, invitationController.acceptInvitation);
router.post('/invitations/:id/reject', authenticateToken, invitationController.rejectInvitation);
router.delete('/invitations/:id', authenticateToken, invitationController.cancelInvitation);

// Group expense routes (must come before /:id routes)
router.post('/expenses', authenticateToken, groupExpenseController.createGroupExpense);
router.post('/expenses/:splitId/settle', authenticateToken, groupExpenseController.settleSplit);
router.delete('/expenses/:expenseId', authenticateToken, groupExpenseController.deleteGroupExpense);

// Group management routes
router.post('/', authenticateToken, groupController.createGroup);
router.get('/', authenticateToken, groupController.getUserGroups);
router.post('/:id/leave', authenticateToken, groupController.leaveGroup);
router.get('/:id', authenticateToken, groupController.getGroupDetails);
router.put('/:id', authenticateToken, groupController.updateGroup);
router.delete('/:id', authenticateToken, groupController.deleteGroup);
router.delete('/:id/members/:memberId', authenticateToken, groupController.removeMember);

// Group-specific routes
router.get('/:groupId/invitations', authenticateToken, invitationController.getGroupInvitations);
router.get('/:groupId/expenses', authenticateToken, groupExpenseController.getGroupExpenses);
router.get('/:groupId/expenses/user', authenticateToken, groupExpenseController.getUserSplitExpenses);
router.get('/:groupId/report', authenticateToken, groupReportController.getGroupReport);
router.get('/:groupId/members/:memberId/balance', authenticateToken, groupReportController.getMemberBalance);
router.get('/:groupId/summary', authenticateToken, groupReportController.getGroupSummary);

module.exports = router;
