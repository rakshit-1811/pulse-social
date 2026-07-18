# Pulse — Mini Social Media Platform

A full-stack social media app built with **Express.js**, **PostgreSQL**, and **vanilla HTML/CSS/JS**.

## Features

- **Auth** — register/login with JWT, passwords hashed with bcrypt
- **User profiles** — display name, username, bio, editable by the owner
- **Posts** — create, delete (own posts only), global feed + "following" feed
- **Comments** — add/view comments on any post
- **Likes** — like/unlike posts, live like counts
- **Follow system** — follow/unfollow users, follower/following lists

## Tech stack

| Layer     | Tech                                  |
|-----------|----------------------------------------|
| Frontend  | HTML, CSS, vanilla JavaScript          |
| Backend   | Node.js + Express.js                   |
| Database  | PostgreSQL (via `pg`)                  |
| Auth      | JWT (`jsonwebtoken`) + `bcryptjs`      |

## Project structure

```
social-app/
├── server.js              # Express app entry point
├── config/db.js           # PostgreSQL connection pool
├── middleware/auth.js     # JWT verification middleware
├── routes/
│   ├── auth.js             # register, login, /me
│   ├── users.js            # profile, edit, follow/unfollow, followers/following
│   ├── posts.js            # feed, create/delete post, like/unlike, comments
│   └── comments.js         # delete comment
├── db/
│   ├── schema.sql          # table definitions
│   └── seed.js             # demo data
└── public/                 # static frontend
    ├── index.html           # login / register
    ├── feed.html            # main feed
    ├── profile.html          # user profile
    ├── css/style.css
    └── js/
        ├── api.js            # fetch wrapper + helpers
        ├── auth.js
        ├── feed.js
        └── profile.js
```

## Setup

### 1. Install dependencies
```bash
cd social-app
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Edit `.env` with your PostgreSQL credentials and a JWT secret.

### 3. Create the database and tables
```bash
createdb pulse_social
psql -U postgres -d pulse_social -f db/schema.sql
```

### 4. (Optional) Seed demo data
```bash
npm run seed
```
This creates 3 demo users (login: `aria@example.com` / `password123`, and similarly `devon@`, `mira@`).

### 5. Run the server
```bash
npm start
# or, with auto-reload during development:
npm run dev
```
Visit **http://localhost:5000**

## API overview

| Method | Endpoint                          | Auth | Description                     |
|--------|------------------------------------|------|----------------------------------|
| POST   | `/api/auth/register`              | —    | Create account                  |
| POST   | `/api/auth/login`                 | —    | Log in, get JWT                 |
| GET    | `/api/auth/me`                    | ✅    | Current user                    |
| GET    | `/api/users/:username`            | opt  | Profile + counts + follow state |
| PUT    | `/api/users/me`                   | ✅    | Update display name / bio       |
| GET    | `/api/users/:username/followers`  | —    | List followers                  |
| GET    | `/api/users/:username/following`  | —    | List following                  |
| POST   | `/api/users/:username/follow`     | ✅    | Follow a user                   |
| DELETE | `/api/users/:username/follow`     | ✅    | Unfollow a user                 |
| GET    | `/api/posts?feed=following`       | opt  | Feed (all or following-only)    |
| GET    | `/api/posts/user/:username`       | opt  | One user's posts                |
| POST   | `/api/posts`                      | ✅    | Create post                     |
| DELETE | `/api/posts/:id`                  | ✅    | Delete own post                 |
| POST   | `/api/posts/:id/like`             | ✅    | Like a post                     |
| DELETE | `/api/posts/:id/like`             | ✅    | Unlike a post                   |
| GET    | `/api/posts/:id/comments`         | —    | List comments                   |
| POST   | `/api/posts/:id/comments`         | ✅    | Add comment                     |
| DELETE | `/api/comments/:id`               | ✅    | Delete own comment              |

All protected routes expect `Authorization: Bearer <token>`.

## Notes for the assignment write-up

- Passwords are never stored in plain text (bcrypt, 10 salt rounds).
- JWTs expire after 7 days by default (`JWT_EXPIRES_IN` in `.env`).
- The `likes` and `follows` tables use `UNIQUE` constraints to prevent duplicate likes/follows at the database level, not just in application code.
- Ownership checks (you can only delete your own posts/comments) happen server-side, not just hidden in the UI.
