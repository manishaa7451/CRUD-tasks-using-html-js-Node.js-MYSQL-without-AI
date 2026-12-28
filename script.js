const userForm = document.getElementById('user-form');
const usersList = document.getElementById('users-list');
const statusMessage = document.getElementById('status');
const submitButton = document.getElementById('submit-button');
const passwordInput = document.getElementById('password');
let users = [];
let editingId = null;

async function requestJson(url, options = {}) {
    const response = await fetch(url, options);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'The request could not be completed');
    }
    return result;
}

function setStatus(message, state = '') {
    statusMessage.textContent = message;
    statusMessage.dataset.state = state;
}

function renderUsers() {
    const searchTerm = document.getElementById('search').value.trim().toLowerCase();
    const filteredUsers = users.filter((user) =>
        `${user.firstname} ${user.lastname} ${user.email}`.toLowerCase().includes(searchTerm)
    );

    usersList.replaceChildren();
    document.getElementById('user-count').textContent = `${users.length} ${users.length === 1 ? 'user' : 'users'}`;

    if (filteredUsers.length === 0) {
        const row = document.createElement('tr');
        row.className = 'empty-row';
        const cell = document.createElement('td');
        cell.colSpan = 3;
        cell.textContent = users.length ? 'No people match this search.' : 'No users yet. Register the first person to get started.';
        row.appendChild(cell);
        usersList.appendChild(row);
        if (statusMessage.dataset.state !== 'error') {
            setStatus(users.length ? 'No matching users.' : 'Your directory is ready.');
        }
        return;
    }

    filteredUsers.forEach((user) => {
        const row = document.createElement('tr');
        const name = document.createElement('td');
        name.textContent = `${user.firstname} ${user.lastname}`;
        const email = document.createElement('td');
        email.className = 'email-cell';
        email.textContent = user.email;
        const actions = document.createElement('td');
        actions.className = 'row-actions';

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'quiet';
        editButton.dataset.action = 'edit';
        editButton.dataset.id = user.id;
        editButton.textContent = 'Edit';
        editButton.setAttribute('aria-label', `Edit ${user.firstname} ${user.lastname}`);

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'delete-button';
        deleteButton.dataset.action = 'delete';
        deleteButton.dataset.id = user.id;
        deleteButton.textContent = 'Delete';
        deleteButton.setAttribute('aria-label', `Delete ${user.firstname} ${user.lastname}`);

        actions.append(editButton, deleteButton);
        row.append(name, email, actions);
        usersList.appendChild(row);
    });

    if (statusMessage.dataset.state !== 'error') {
        setStatus(`Showing ${filteredUsers.length} of ${users.length} users.`);
    }
}

async function loadUsers() {
    const refreshButton = document.getElementById('refresh');
    refreshButton.disabled = true;
    setStatus('Loading users...');
    try {
        users = await requestJson('/api/users');
        renderUsers();
    } catch (error) {
        users = [];
        renderUsers();
        setStatus(error.message, 'error');
    } finally {
        refreshButton.disabled = false;
    }
}

function setEditingUser(user) {
    editingId = user ? user.id : null;
    document.getElementById('form-title').textContent = user ? 'Edit person' : 'Add a person';
    document.getElementById('form-mode').textContent = user ? 'Editing record' : 'New record';
    submitButton.textContent = user ? 'Save changes' : 'Register user';
    document.getElementById('cancel-edit').hidden = !user;
    passwordInput.required = !user;
    passwordInput.value = '';
    document.getElementById('password-hint').textContent = user
        ? 'Leave blank to keep the current password.'
        : 'Use at least 8 characters.';

    if (user) {
        document.getElementById('firstname').value = user.firstname;
        document.getElementById('lastname').value = user.lastname;
        document.getElementById('email').value = user.email;
    } else {
        userForm.reset();
    }
}

userForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!userForm.reportValidity()) return;

    const wasEditing = editingId !== null;
    const payload = {
        firstname: document.getElementById('firstname').value.trim(),
        lastname: document.getElementById('lastname').value.trim(),
        email: document.getElementById('email').value.trim(),
        password: passwordInput.value
    };
    if (editingId && !payload.password) delete payload.password;

    submitButton.disabled = true;
    setStatus(editingId ? 'Saving changes...' : 'Registering user...');
    try {
        const url = wasEditing ? `/api/users/${editingId}` : '/api/users';
        const method = wasEditing ? 'PUT' : 'POST';
        await requestJson(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        setEditingUser(null);
        await loadUsers();
        setStatus(wasEditing ? 'User updated successfully.' : 'User registered successfully.', 'success');
    } catch (error) {
        setStatus(error.message, 'error');
    } finally {
        submitButton.disabled = false;
    }
});

usersList.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const user = users.find((item) => String(item.id) === button.dataset.id);
    if (!user) return;

    if (button.dataset.action === 'edit') {
        setEditingUser(user);
        document.getElementById('firstname').focus();
        return;
    }

    if (!window.confirm(`Delete ${user.firstname} ${user.lastname}? This cannot be undone.`)) return;

    button.disabled = true;
    setStatus('Deleting user...');
    try {
        await requestJson(`/api/users/${user.id}`, { method: 'DELETE' });
        if (editingId === user.id) setEditingUser(null);
        await loadUsers();
        setStatus('User deleted successfully.', 'success');
    } catch (error) {
        setStatus(error.message, 'error');
        button.disabled = false;
    }
});

document.getElementById('cancel-edit').addEventListener('click', () => setEditingUser(null));
document.getElementById('search').addEventListener('input', renderUsers);
document.getElementById('refresh').addEventListener('click', loadUsers);

loadUsers();
