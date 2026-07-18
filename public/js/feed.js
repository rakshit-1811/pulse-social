(function () {
  if (!requireAuthOrRedirect()) return;

  const me = getStoredUser();
  const feedContainer = document.getElementById('feedContainer');
  const postContent = document.getElementById('postContent');
  const charCount = document.getElementById('charCount');
  const postBtn = document.getElementById('postBtn');
  const sidebarProfile = document.getElementById('sidebarProfile');
  const logoutBtn = document.getElementById('logoutBtn');
  const scopeButtons = document.querySelectorAll('.nav-link[data-scope]');
  const profileLink = document.getElementById('profileLink');

  let currentScope = 'all';
  const expandedComments = new Set();

  profileLink.href = `/profile.html?username=${me.username}`;

  logoutBtn.addEventListener('click', () => {
    clearToken();
    window.location.href = '/index.html';
  });

  postContent.addEventListener('input', () => {
    charCount.textContent = `${postContent.value.length} / 500`;
  });

  scopeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      scopeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentScope = btn.dataset.scope;
      loadFeed();
    });
  });

  postBtn.addEventListener('click', async () => {
    const content = postContent.value.trim();
    if (!content) return;
    postBtn.disabled = true;
    try {
      await apiRequest('/posts', { method: 'POST', body: { content } });
      postContent.value = '';
      charCount.textContent = '0 / 500';
      loadFeed();
    } catch (err) {
      alert(err.message);
    } finally {
      postBtn.disabled = false;
    }
  });

  async function loadSidebar() {
    try {
      const data = await apiRequest(`/users/${me.username}`);
      sidebarProfile.innerHTML = `
        ${avatarHtml(data.user, 52)}
        <div>
          <div class="profile-display-name" style="font-size:16px">${escapeHtml(data.user.displayName)}</div>
          <div class="post-author-username">@${escapeHtml(data.user.username)}</div>
        </div>
        <div class="stat-row">
          <div class="stat"><span class="stat-num">${data.postCount}</span><span class="stat-label">Posts</span></div>
          <div class="stat"><span class="stat-num">${data.followerCount}</span><span class="stat-label">Followers</span></div>
          <div class="stat"><span class="stat-num">${data.followingCount}</span><span class="stat-label">Following</span></div>
        </div>
      `;
    } catch (err) {
      sidebarProfile.innerHTML = `<div class="loading-hint">Couldn't load profile</div>`;
    }
  }

  function postCardHtml(post) {
    const liked = post.likedByViewer;
    return `
      <article class="post-card" data-post-id="${post.id}">
        <div class="post-header">
          ${avatarHtml(post.author, 38)}
          <div>
            <div class="post-author-name"><a href="/profile.html?username=${post.author.username}">${escapeHtml(post.author.displayName)}</a></div>
            <div class="post-author-username">@${escapeHtml(post.author.username)}</div>
          </div>
          <div class="post-time">${timeAgo(post.createdAt)}</div>
        </div>
        <div class="post-content">${escapeHtml(post.content)}</div>
        <div class="post-actions">
          <button class="action-btn like-btn ${liked ? 'liked' : ''}" data-liked="${liked}">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="${liked ? 'currentColor' : 'none'}">
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>
            </svg>
            <span class="like-count">${post.likeCount}</span>
          </button>
          <button class="action-btn comment-toggle-btn">
            <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
            </svg>
            <span class="comment-count">${post.commentCount}</span>
          </button>
          ${post.author.username === me.username ? `<button class="action-btn delete-post-btn" style="margin-left:auto">Delete</button>` : ''}
        </div>
        <div class="comments-section" style="display:none"></div>
      </article>
    `;
  }

  function commentRowHtml(comment) {
    return `
      <div class="comment-row" data-comment-id="${comment.id}">
        ${avatarHtml(comment.author, 28)}
        <div class="comment-bubble">
          <span class="comment-author">${escapeHtml(comment.author.displayName || comment.author.username)}</span>${escapeHtml(comment.content)}
          <div class="comment-time">${timeAgo(comment.createdAt)}</div>
        </div>
      </div>
    `;
  }

  async function loadFeed() {
    feedContainer.innerHTML = `<div class="loading-hint">Loading feed...</div>`;
    try {
      const query = currentScope === 'following' ? '?feed=following' : '';
      const data = await apiRequest(`/posts${query}`);
      if (data.posts.length === 0) {
        feedContainer.innerHTML = `<div class="empty-state">${currentScope === 'following' ? "Follow people to see their posts here." : "No posts yet. Be the first to say something."}</div>`;
        return;
      }
      feedContainer.innerHTML = data.posts.map(postCardHtml).join('');
    } catch (err) {
      feedContainer.innerHTML = `<div class="empty-state">Couldn't load the feed: ${escapeHtml(err.message)}</div>`;
    }
  }

  // Event delegation for like / comment / delete actions on post cards
  feedContainer.addEventListener('click', async (e) => {
    const card = e.target.closest('.post-card');
    if (!card) return;
    const postId = card.dataset.postId;

    if (e.target.closest('.like-btn')) {
      const btn = card.querySelector('.like-btn');
      const liked = btn.dataset.liked === 'true';
      btn.disabled = true;
      try {
        const data = liked
          ? await apiRequest(`/posts/${postId}/like`, { method: 'DELETE' })
          : await apiRequest(`/posts/${postId}/like`, { method: 'POST' });
        btn.dataset.liked = String(data.liked);
        btn.classList.toggle('liked', data.liked);
        btn.querySelector('.like-count').textContent = data.likeCount;
        btn.querySelector('svg').setAttribute('fill', data.liked ? 'currentColor' : 'none');
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (e.target.closest('.comment-toggle-btn')) {
      const section = card.querySelector('.comments-section');
      const isOpen = section.style.display !== 'none';
      if (isOpen) {
        section.style.display = 'none';
      } else {
        section.style.display = 'block';
        await loadComments(postId, section);
      }
      return;
    }

    if (e.target.closest('.delete-post-btn')) {
      if (!confirm('Delete this post?')) return;
      try {
        await apiRequest(`/posts/${postId}`, { method: 'DELETE' });
        card.remove();
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    if (e.target.closest('.comment-submit-btn')) {
      const input = card.querySelector('.comment-input');
      const content = input.value.trim();
      if (!content) return;
      try {
        await apiRequest(`/posts/${postId}/comments`, { method: 'POST', body: { content } });
        input.value = '';
        const section = card.querySelector('.comments-section');
        await loadComments(postId, section);
        const countEl = card.querySelector('.comment-count');
        countEl.textContent = Number(countEl.textContent) + 1;
      } catch (err) {
        alert(err.message);
      }
      return;
    }
  });

  // Allow pressing Enter inside a comment input to submit
  feedContainer.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('comment-input')) {
      e.preventDefault();
      e.target.closest('.post-card').querySelector('.comment-submit-btn').click();
    }
  });

  async function loadComments(postId, section) {
    section.innerHTML = `<div class="loading-hint">Loading comments...</div>`;
    try {
      const data = await apiRequest(`/posts/${postId}/comments`);
      const rows = data.comments.map(commentRowHtml).join('');
      section.innerHTML = `
        ${rows || '<div class="empty-state" style="padding:10px 0">No comments yet.</div>'}
        <div class="comment-form">
          <input type="text" class="comment-input" placeholder="Write a comment..." maxlength="280">
          <button class="btn btn-primary comment-submit-btn">Send</button>
        </div>
      `;
    } catch (err) {
      section.innerHTML = `<div class="empty-state">Couldn't load comments.</div>`;
    }
  }

  loadSidebar();
  loadFeed();
})();
