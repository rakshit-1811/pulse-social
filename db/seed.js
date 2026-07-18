// Seeds the database with a few demo users and posts.
// Usage: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const demoUsers = [
  { username: 'aria', email: 'aria@example.com', password: 'password123', display_name: 'Aria Chen', bio: 'building things, one commit at a time', avatar_color: '#8AFFC1' },
  { username: 'devon', email: 'devon@example.com', password: 'password123', display_name: 'Devon Lake', bio: 'coffee, code, repeat', avatar_color: '#FF8A6B' },
  { username: 'mira', email: 'mira@example.com', password: 'password123', display_name: 'Mira Osei', bio: 'CS student · open source', avatar_color: '#6BA8FF' }
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Seeding database...');
    const userIds = {};

    for (const u of demoUsers) {
      const hash = await bcrypt.hash(u.password, 10);
      const result = await client.query(
        `INSERT INTO users (username, email, password_hash, display_name, bio, avatar_color)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (username) DO NOTHING
         RETURNING id`,
        [u.username, u.email, hash, u.display_name, u.bio, u.avatar_color]
      );
      if (result.rows[0]) userIds[u.username] = result.rows[0].id;
    }

    // Re-fetch in case some already existed
    const { rows: allUsers } = await client.query('SELECT id, username FROM users');
    allUsers.forEach(u => (userIds[u.username] = u.id));

    const posts = [
      { user: 'aria', content: 'Just pushed my first full-stack app live. Feels good.' },
      { user: 'devon', content: 'Anyone else debugging CSS at 2am? just me? ok.' },
      { user: 'mira', content: 'PostgreSQL joins finally clicked for me today.' }
    ];

    const postIds = [];
    for (const p of posts) {
      const result = await client.query(
        `INSERT INTO posts (user_id, content) VALUES ($1, $2) RETURNING id`,
        [userIds[p.user], p.content]
      );
      postIds.push(result.rows[0].id);
    }

    await client.query(
      `INSERT INTO follows (follower_id, following_id) VALUES ($1, $2), ($3, $4)
       ON CONFLICT DO NOTHING`,
      [userIds.aria, userIds.devon, userIds.mira, userIds.aria]
    );

    await client.query(
      `INSERT INTO likes (post_id, user_id) VALUES ($1, $2), ($1, $3)
       ON CONFLICT DO NOTHING`,
      [postIds[0], userIds.devon, userIds.mira]
    );

    await client.query(
      `INSERT INTO comments (post_id, user_id, content) VALUES ($1, $2, $3)`,
      [postIds[0], userIds.mira, 'This is awesome, congrats!']
    );

    console.log('Seed complete. Demo login: aria@example.com / password123');
  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    client.release();
    pool.end();
  }
}

seed();
