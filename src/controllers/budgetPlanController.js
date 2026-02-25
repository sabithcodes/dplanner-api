const { pool } = require('../config/database');

class BudgetPlanController {
  /**
   * Create a custom budget plan
   */
  async create(req, res) {
    try {
      const { name, allocations } = req.body;
      const userId = req.user.id;

      // Validate input
      if (!name || !allocations || !Array.isArray(allocations) || allocations.length === 0) {
        return res.status(400).json({ error: 'Plan name and category allocations are required' });
      }

      // Validate total percentage does not exceed 100 and is > 0
      const total = allocations.reduce((sum, alloc) => sum + parseFloat(alloc.allocation_percentage), 0);
      if (total <= 0) {
        return res.status(400).json({ error: 'Total percentage must be greater than 0%' });
      }
      if (total > 100.01) {
        return res.status(400).json({ error: 'Total percentage cannot exceed 100%' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        // Insert budget plan
        const [result] = await connection.query(
          `INSERT INTO budget_plans (user_id, name, is_custom) VALUES (?, ?, 1)`,
          [userId, name]
        );

        const planId = result.insertId;

        // Insert allocations
        for (const alloc of allocations) {
          await connection.query(
            `INSERT INTO budget_plan_allocations (budget_plan_id, category_id, allocation_percentage)
             VALUES (?, ?, ?)`,
            [planId, alloc.category_id, alloc.allocation_percentage]
          );
        }

        await connection.commit();

        res.status(201).json({
          message: 'Budget plan created successfully',
          plan: {
            id: planId,
            name,
            allocations,
            is_custom: true
          }
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Create budget plan error:', error);
      res.status(500).json({ error: 'Server error', message: error.message });
    }
  }

  /**
   * Get all budget plans (only user's custom plans)
   */
  async getAll(req, res) {
    try {
      const userId = req.user.id;

      // Get custom plans with their category allocations
      const [plans] = await pool.query(
        `SELECT bp.id, bp.name, bp.is_custom, bp.created_at
         FROM budget_plans bp
         WHERE bp.user_id = ?
         ORDER BY bp.created_at DESC`,
        [userId]
      );

      // Get allocations for each plan
      const plansWithAllocations = await Promise.all(
        plans.map(async (plan) => {
          const [allocations] = await pool.query(
            `SELECT bpa.category_id, bpa.allocation_percentage, c.name as category_name, c.icon, c.color
             FROM budget_plan_allocations bpa
             JOIN categories c ON bpa.category_id = c.id
             WHERE bpa.budget_plan_id = ?`,
            [plan.id]
          );

          return {
            id: plan.id,
            name: plan.name,
            allocations: allocations.map(a => ({
              category_id: a.category_id,
              category_name: a.category_name,
              icon: a.icon,
              color: a.color,
              allocation_percentage: parseFloat(a.allocation_percentage)
            })),
            is_custom: true,
            created_at: plan.created_at
          };
        })
      );

      res.json({
        plans: plansWithAllocations
      });
    } catch (error) {
      console.error('Get budget plans error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get a single budget plan
   */
  async getById(req, res) {
    try {
      const planId = req.params.id;
      const userId = req.user.id;

      const [plans] = await pool.query(
        `SELECT id, name, needs_percentage as needs, wants_percentage as wants,
                savings_percentage as savings, is_custom
         FROM budget_plans 
         WHERE id = ? AND user_id = ?`,
        [planId, userId]
      );

      if (plans.length === 0) {
        return res.status(404).json({ error: 'Budget plan not found' });
      }

      res.json({ plan: plans[0] });
    } catch (error) {
      console.error('Get budget plan error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Delete a custom budget plan
   */
  async delete(req, res) {
    try {
      const planId = req.params.id;
      const userId = req.user.id;

      const [result] = await pool.query(
        'DELETE FROM budget_plans WHERE id = ? AND user_id = ?',
        [planId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Budget plan not found' });
      }

      res.json({ message: 'Budget plan deleted successfully' });
    } catch (error) {
      console.error('Delete budget plan error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
}

module.exports = new BudgetPlanController();
