const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// DELETE /api/comments/:id — only the author can delete
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT user_id FROM comments WHERE id = $1', [req.params.id]);
    const comment = result.rows[0];
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.user_id !== req.user.id) return res.status(403).json({ error: 'You can only delete your own comments' });

    await pool.query('DELETE FROM comments WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

module.exports = router;
