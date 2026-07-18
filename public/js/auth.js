(function () {
  // If already logged in, skip straight to the feed.
  if (getToken()) {
    window.location.href = '/feed.html';
    return;
  }

  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const subtitle = document.getElementById('subtitle');
  const switchPrompt = document.getElementById('switchPrompt');
  const errorBox = document.getElementById('formError');

  let mode = 'login';

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('visible');
  }

  function clearError() {
    errorBox.classList.remove('visible');
  }

  function renderSwitch() {
    if (mode === 'login') {
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
      subtitle.textContent = "Sign in to see what's happening";
      switchPrompt.innerHTML = 'Don\'t have an account? <a href="#" id="switchLink">Sign up</a>';
    } else {
      loginForm.style.display = 'none';
      registerForm.style.display = 'block';
      subtitle.textContent = 'Join Pulse and start posting';
      switchPrompt.innerHTML = 'Already have an account? <a href="#" id="switchLink">Sign in</a>';
    }
    document.getElementById('switchLink').addEventListener('click', (e) => {
      e.preventDefault();
      mode = mode === 'login' ? 'register' : 'login';
      clearError();
      renderSwitch();
    });
  }
  renderSwitch();

  function afterAuthSuccess(data) {
    setToken(data.token);
    setStoredUser(data.user);
    window.location.href = '/feed.html';
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    const submitBtn = loginForm.querySelector('button');
    submitBtn.disabled = true;
    try {
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const data = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
      afterAuthSuccess(data);
    } catch (err) {
      showError(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    const submitBtn = registerForm.querySelector('button');
    submitBtn.disabled = true;
    try {
      const displayName = document.getElementById('regDisplayName').value.trim();
      const username = document.getElementById('regUsername').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;
      const data = await apiRequest('/auth/register', { method: 'POST', body: { displayName, username, email, password } });
      afterAuthSuccess(data);
    } catch (err) {
      showError(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
