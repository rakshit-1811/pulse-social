const express = require('express');
const pool = require('../config/db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarColor: row.avatar_color,
    createdAt: row.created_at
  };
}

// GET /api/users/:username — profile with counts + viewer's follow state
router.get('/:username', optionalAuth, async (req, res) => {
  try {
    const { username } = req.params;
    const userResult = await pool.query('SELECT * FROM users WHERE username = $1', [username.toLowerCase()]);
    const user = userResult.rows[0];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const counts = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM posts WHERE user_id = $1) AS post_count,
        (SELECT COUNT(*) FROM follows WHERE following_id = $1) AS follower_count,
        (SELECT COUNT(*) FROM follows WHERE follower_id = $1) AS following_count`,
      [user.id]
    );

    let isFollowing = false;
    if (req.user && req.user.id !== user.id) {
      const followCheck = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
        [req.user.id, user.id]
      );
      isFollowing = followCheck.rows.length > 0;
    }

    res.json({
      user: publicUser(user),
      postCount: Number(counts.rows[0].post_count),
      followerCount: Number(counts.rows[0].follower_count),
      followingCount: Number(counts.rows[0].following_count),
      isFollowing,
      isSelf: req.user ? req.user.id === user.id : false
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// PUT /api/users/me — update own profile (displayName, bio)
router.put('/me', requireAuth, async (req, res) => {
  try {
    const { displayName, bio } = req.body;
    if (displayName !== undefined && !displayName.trim()) {
      return res.status(400).json({ error: 'displayName cannot be empty' });
    }
    if (bio !== undefined && bio.length > 280) {
      return res.status(400).json({ error: 'Bio must be 280 characters or fewer' });
    }

    const result = await pool.query(
      `UPDATE users SET
        display_name = COALESCE($1, display_name),
        bio = COALESCE($2, bio)
       WHERE id = $3
       RETURNING *`,
      [displayName, bio, req.user.id]
    );

    res.json({ user: publicUser(result.rows[0]) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// GET /api/users/:username/followers
router.get('/:username/followers', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.avatar_color
       FROM follows f
       JOIN users u ON u.id = f.follower_id
       JOIN users target ON target.id = f.following_id
       WHERE target.username = $1
       ORDER BY f.created_at DESC`,
      [req.params.username.toLowerCase()]
    );
    res.json({ followers: result.rows.map(r => ({
      id: r.id, username: r.username, displayName: r.display_name, avatarColor: r.avatar_color
    })) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch followers' });
  }
});

// GET /api/users/:username/following
router.get('/:username/following', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.avatar_color
       FROM follows f
       JOIN users u ON u.id = f.following_id
       JOIN users source ON source.id = f.follower_id
       WHERE source.username = $1
       ORDER BY f.created_at DESC`,
      [req.params.username.toLowerCase()]
    );
    res.json({ following: result.rows.map(r => ({
      id: r.id, username: r.username, displayName: r.display_name, avatarColor: r.avatar_color
    })) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch following' });
  }
});

// POST /api/users/:username/follow
router.post('/:username/follow', requireAuth, async (req, res) => {
  try {
    const targetResult = await pool.query('SELECT id FROM users WHERE username = $1', [req.params.username.toLowerCase()]);
    const target = targetResult.rows[0];
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself' });

    await pool.query(
      'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, target.id]
    );
    res.status(201).json({ following: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to follow user' });
  }
});

// DELETE /api/users/:username/follow
router.delete('/:username/follow', requireAuth, async (req, res) => {
  try {
    const targetResult = await pool.query('SELECT id FROM users WHERE username = $1', [req.params.username.toLowerCase()]);
    const target = targetResult.rows[0];
    if (!target) return res.status(404).json({ error: 'User not found' });

    await pool.query(
      'DELETE FROM follows WHERE follower_id = $1 AND following_id = $2',
      [req.user.id, target.id]
    );
    res.json({ following: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to unfollow user' });
  }
});

module.exports = router;
