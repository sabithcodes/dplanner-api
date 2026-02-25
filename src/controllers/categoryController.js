const { pool } = require('../config/database');

class CategoryController {
  constructor() {
    this.getAll = this.getAll.bind(this);
    this.create = this.create.bind(this);
    this.update = this.update.bind(this);
    this.delete = this.delete.bind(this);
  }

  async getAll(req, res) {
    try {
      console.log('=== GET CATEGORIES REQUEST ===');
      console.log('User ID:', req.user?.id);
      
      const userId = req.user.id;

      let categories = [];
      
      try {
        console.log('Fetching user categories...');
        // Get user's custom categories from database
        const [result] = await pool.query(
          'SELECT * FROM categories WHERE user_id = ? ORDER BY created_at DESC',
          [userId]
        );
        categories = result.map(c => ({
          ...c,
          isDefault: false
        }));
        console.log('User categories found:', categories.length);
      } catch (dbError) {
        // If table doesn't exist, return empty array
        console.log('Categories table error:', dbError.message);
        categories = [];
      }

      console.log('Total categories to return:', categories.length);
      if (categories.length > 0) {
        console.log('Category IDs:', categories.map(c => c.id));
        console.log('Category names:', categories.map(c => `${c.name} (${c.type})`));
      }
      res.json({ categories });
    } catch (error) {
      console.error('Get categories error:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ error: 'Server error', message: error.message });
    }
  }

  async create(req, res) {
    try {
      const { name, type, icon, color } = req.body;
      const userId = req.user.id;

      if (!name || !type || !icon || !color) {
        return res.status(400).json({ error: 'All fields are required' });
      }

      if (type !== 'expense' && type !== 'income') {
        return res.status(400).json({ error: 'Type must be expense or income' });
      }

      const [result] = await pool.query(
        'INSERT INTO categories (user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?)',
        [userId, name, type, icon, color]
      );

      const [category] = await pool.query(
        'SELECT * FROM categories WHERE id = ?',
        [result.insertId]
      );

      res.status(201).json({ 
        message: 'Category created successfully', 
        category: { ...category[0], isDefault: false }
      });
    } catch (error) {
      console.error('Create category error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async update(req, res) {
    try {
      const categoryId = req.params.id;
      const { name, icon, color } = req.body;
      const userId = req.user.id;

      const [existing] = await pool.query(
        'SELECT * FROM categories WHERE id = ? AND user_id = ?',
        [categoryId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }

      await pool.query(
        'UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?',
        [name, icon, color, categoryId]
      );

      const [category] = await pool.query(
        'SELECT * FROM categories WHERE id = ?',
        [categoryId]
      );

      res.json({ 
        message: 'Category updated successfully', 
        category: { ...category[0], isDefault: false }
      });
    } catch (error) {
      console.error('Update category error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async delete(req, res) {
    try {
      const categoryId = req.params.id;
      const userId = req.user.id;

      const [result] = await pool.query(
        'DELETE FROM categories WHERE id = ? AND user_id = ?',
        [categoryId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }

      res.json({ message: 'Category deleted successfully' });
    } catch (error) {
      console.error('Delete category error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
}

module.exports = new CategoryController();
