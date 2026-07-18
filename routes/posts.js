const express = require('express');
const pool = require('../config/db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Shared query fragment: post + author + counts + viewer's like state
function feedQuery(viewerId) {
  return `
    SELECT
      p.id, p.content, p.created_at,
      u.username, u.display_name, u.avatar_color,
      (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
      (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
      ${viewerId ? `, EXISTS(SELECT 1 FROM likes l2 WHERE l2.post_id = p.id AND l2.user_id = ${Number(viewerId)}) AS liked_by_viewer` : ', false AS liked_by_viewer'}
    FROM posts p
    JOIN users u ON u.id = p.user_id
  `;
}

function shapePost(row) {
  return {
    id: row.id,
    content: row.content,
    createdAt: row.created_at,
    author: {
      username: row.username,
      displayName: row.display_name,
      avatarColor: row.avatar_color
    },
    likeCount: Number(row.like_count),
    commentCount: Number(row.comment_count),
    likedByViewer: row.liked_by_viewer
  };
}

// GET /api/posts — global feed, newest first (optionally scoped to ?feed=following)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const viewerId = req.user ? req.user.id : null;
    let query = feedQuery(viewerId);
    const params = [];

    if (req.query.feed === 'following' && viewerId) {
      query += ` WHERE p.user_id IN (SELECT following_id FROM follows WHERE follower_id = $1) OR p.user_id = $1`;
      params.push(viewerId);
    }

    query += ' ORDER BY p.created_at DESC LIMIT 100';

    const result = await pool.query(query, params);
    res.json({ posts: result.rows.map(shapePost) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

// GET /api/posts/user/:username — one user's posts
router.get('/user/:username', optionalAuth, async (req, res) => {
  try {
    const viewerId = req.user ? req.user.id : null;
    const query = feedQuery(viewerId) + ' WHERE u.username = $1 ORDER BY p.created_at DESC';
    const result = await pool.query(query, [req.params.username.toLowerCase()]);
    res.json({ posts: result.rows.map(shapePost) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch user's posts" });
  }
});

// POST /api/posts — create a post
router.post('/', requireAuth, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Post content cannot be empty' });
    }
    if (content.length > 500) {
      return res.status(400).json({ error: 'Post must be 500 characters or fewer' });
    }

    const inserted = await pool.query(
      'INSERT INTO posts (user_id, content) VALUES ($1, $2) RETURNING id',
      [req.user.id, content.trim()]
    );

    const query = feedQuery(req.user.id) + ' WHERE p.id = $1';
    const result = await pool.query(query, [inserted.rows[0].id]);
    res.status(201).json({ post: shapePost(result.rows[0]) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// DELETE /api/posts/:id — only the author can delete
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT user_id FROM posts WHERE id = $1', [req.params.id]);
    const post = result.rows[0];
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can only delete your own posts' });

    await pool.query('DELETE FROM posts WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

// POST /api/posts/:id/like
router.post('/:id/like', requireAuth, async (req, res) => {
  try {
    const postCheck = await pool.query('SELECT id FROM posts WHERE id = $1', [req.params.id]);
    if (!postCheck.rows[0]) return res.status(404).json({ error: 'Post not found' });

    await pool.query(
      'INSERT INTO likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.params.id, req.user.id]
    );
    const countResult = await pool.query('SELECT COUNT(*) FROM likes WHERE post_id = $1', [req.params.id]);
    res.status(201).json({ liked: true, likeCount: Number(countResult.rows[0].count) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to like post' });
  }
});

// DELETE /api/posts/:id/like
router.delete('/:id/like', requireAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM likes WHERE post_id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    const countResult = await pool.query('SELECT COUNT(*) FROM likes WHERE post_id = $1', [req.params.id]);
    res.json({ liked: false, likeCount: Number(countResult.rows[0].count) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to unlike post' });
  }
});

// GET /api/posts/:id/comments
router.get('/:id/comments', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.content, c.created_at, u.username, u.display_name, u.avatar_color
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC`,
      [req.params.id]
    );
    res.json({
      comments: result.rows.map(r => ({
        id: r.id,
        content: r.content,
        createdAt: r.created_at,
        author: { username: r.username, displayName: r.display_name, avatarColor: r.avatar_color }
      }))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// POST /api/posts/:id/comments
router.post('/:id/comments', requireAuth, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment cannot be empty' });
    }
    if (content.length > 280) {
      return res.status(400).json({ error: 'Comment must be 280 characters or fewer' });
    }

    const postCheck = await pool.query('SELECT id FROM posts WHERE id = $1', [req.params.id]);
    if (!postCheck.rows[0]) return res.status(404).json({ error: 'Post not found' });

    const inserted = await pool.query(
      `INSERT INTO comments (post_id, user_id, content) VALUES ($1, $2, $3)
       RETURNING id, content, created_at`,
      [req.params.id, req.user.id, content.trim()]
    );

    res.status(201).json({
      comment: {
        id: inserted.rows[0].id,
        content: inserted.rows[0].content,
        createdAt: inserted.rows[0].created_at,
        author: { username: req.user.username }
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

module.exports = router;
