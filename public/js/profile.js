(function () {
  if (!requireAuthOrRedirect()) return;

  const me = getStoredUser();
  const params = new URLSearchParams(window.location.search);
  const username = params.get('username') || me.username;

  const profileHeader = document.getElementById('profileHeader');
  const editSection = document.getElementById('editSection');
  const tabContent = document.getElementById('tabContent');
  const logoutBtn = document.getElementById('logoutBtn');
  const tabButtons = document.querySelectorAll('.nav-link[data-tab]');

  let currentTab = 'posts';
  let profileData = null;

  logoutBtn.addEventListener('click', () => {
    clearToken();
    window.location.href = '/index.html';
  });

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.dataset.tab;
      loadTab();
    });
  });

  function postCardHtml(post) {
    const liked = post.likedByViewer;
    return `
      <article class="post-card" data-post-id="${post.id}">
        <div class="post-header">
          ${avatarHtml(post.author, 38)}
          <div>
            <div class="post-author-name">${escapeHtml(post.author.displayName)}</div>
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
          <span class="action-btn"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg><span>${post.commentCount}</span></span>
          ${post.author.username === me.username ? `<button class="action-btn delete-post-btn" style="margin-left:auto">Delete</button>` : ''}
        </div>
      </article>
    `;
  }

  function userRowHtml(u) {
    const isMe = u.username === me.username;
    return `
      <div class="follow-list-item">
        ${avatarHtml(u, 36)}
        <div style="flex:1">
          <div class="post-author-name"><a href="/profile.html?username=${u.username}">${escapeHtml(u.displayName)}</a></div>
          <div class="post-author-username">@${escapeHtml(u.username)}</div>
        </div>
        ${isMe ? '' : `<button class="btn btn-outline follow-btn-small" data-username="${u.username}">View</button>`}
      </div>
    `;
  }

  async function loadHeader() {
    try {
      const data = await apiRequest(`/users/${username}`);
      profileData = data;
      const { user, postCount, followerCount, followingCount, isFollowing, isSelf } = data;

      profileHeader.innerHTML = `
        ${avatarHtml(user, 72)}
        <div class="profile-header-info">
          <div class="profile-display-name">${escapeHtml(user.displayName)}</div>
          <div class="profile-username">@${escapeHtml(user.username)}</div>
          ${user.bio ? `<div class="profile-bio">${escapeHtml(user.bio)}</div>` : ''}
          <div class="stat-row">
            <div class="stat"><span class="stat-num">${postCount}</span><span class="stat-label">Posts</span></div>
            <div class="stat"><span class="stat-num">${followerCount}</span><span class="stat-label">Followers</span></div>
            <div class="stat"><span class="stat-num">${followingCount}</span><span class="stat-label">Following</span></div>
          </div>
        </div>
        <div>
          ${isSelf
            ? `<button class="btn btn-outline" id="editProfileBtn">Edit profile</button>`
            : `<button class="btn ${isFollowing ? 'btn-following' : 'btn-primary'}" id="followBtn" data-following="${isFollowing}">${isFollowing ? 'Following' : 'Follow'}</button>`
          }
        </div>
      `;

      if (isSelf) {
        document.getElementById('editProfileBtn').addEventListener('click', () => {
          document.getElementById('editDisplayName').value = user.displayName;
          document.getElementById('editBio').value = user.bio || '';
          editSection.style.display = 'block';
        });
      } else {
        document.getElementById('followBtn').addEventListener('click', async (e) => {
          const btn = e.target;
          const following = btn.dataset.following === 'true';
          btn.disabled = true;
          try {
            const result = following
              ? await apiRequest(`/users/${username}/follow`, { method: 'DELETE' })
              : await apiRequest(`/users/${username}/follow`, { method: 'POST' });
            btn.dataset.following = String(result.following);
            btn.textContent = result.following ? 'Following' : 'Follow';
            btn.classList.toggle('btn-following', result.following);
            btn.classList.toggle('btn-primary', !result.following);
            loadHeader();
          } catch (err) {
            alert(err.message);
          } finally {
            btn.disabled = false;
          }
        });
      }
    } catch (err) {
      profileHeader.innerHTML = `<div class="empty-state">Couldn't load this profile.</div>`;
    }
  }

  document.getElementById('cancelEditBtn').addEventListener('click', () => {
    editSection.style.display = 'none';
  });

  document.getElementById('saveProfileBtn').addEventListener('click', async () => {
    const displayName = document.getElementById('editDisplayName').value.trim();
    const bio = document.getElementById('editBio').value;
    try {
      const data = await apiRequest('/users/me', { method: 'PUT', body: { displayName, bio } });
      setStoredUser({ ...me, displayName: data.user.displayName, bio: data.user.bio });
      editSection.style.display = 'none';
      loadHeader();
    } catch (err) {
      alert(err.message);
    }
  });

  async function loadTab() {
    tabContent.innerHTML = `<div class="loading-hint">Loading...</div>`;
    try {
      if (currentTab === 'posts') {
        const data = await apiRequest(`/posts/user/${username}`);
        tabContent.innerHTML = data.posts.length
          ? data.posts.map(postCardHtml).join('')
          : `<div class="empty-state">No posts yet.</div>`;
      } else if (currentTab === 'followers') {
        const data = await apiRequest(`/users/${username}/followers`);
        tabContent.innerHTML = data.followers.length
          ? `<div class="sidebar-card">${data.followers.map(userRowHtml).join('')}</div>`
          : `<div class="empty-state">No followers yet.</div>`;
      } else if (currentTab === 'following') {
        const data = await apiRequest(`/users/${username}/following`);
        tabContent.innerHTML = data.following.length
          ? `<div class="sidebar-card">${data.following.map(userRowHtml).join('')}</div>`
          : `<div class="empty-state">Not following anyone yet.</div>`;
      }
    } catch (err) {
      tabContent.innerHTML = `<div class="empty-state">Couldn't load this.</div>`;
    }
  }

  tabContent.addEventListener('click', async (e) => {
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
    }

    if (e.target.closest('.delete-post-btn')) {
      if (!confirm('Delete this post?')) return;
      try {
        await apiRequest(`/posts/${postId}`, { method: 'DELETE' });
        card.remove();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  loadHeader();
  loadTab();
})();
