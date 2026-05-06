/* =============================================
   TaskTrack – script.js
   All front-end logic
   ============================================= */

const API = 'api.php';

// ── Helpers ────────────────────────────────────
async function req(action, data = {}) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data })
  });
  return res.json();
}

function priorityBadge(p) {
  const map = { High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low' };
  return `<span class="badge ${map[p] || ''}">${p}</span>`;
}

function statusBadge(s) {
  const map = { 'Done': 'badge-done', 'In Progress': 'badge-progress', 'Pending': 'badge-pending' };
  return `<span class="badge ${map[s] || ''}">${s}</span>`;
}

function showMsg(id, type, text) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = type === 'error' ? 'error-msg' : 'success-msg';
  el.textContent = text;
  setTimeout(() => el.classList.add('hidden'), 3000);
}

// ── Login ───────────────────────────────────────
let currentRole = 'admin';

function selectRole(role, btn) {
  currentRole = role;
  document.querySelectorAll('.role-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('id-label').textContent = role === 'admin' ? 'Admin ID' : 'Employee ID';
}

async function login() {
  const id = document.getElementById('user-id').value.trim();
  const errEl = document.getElementById('error-msg');
  errEl.classList.add('hidden');

  if (!id) { errEl.classList.remove('hidden'); errEl.textContent = 'Please enter your ID.'; return; }

  if (currentRole === 'admin') {
    // Admin: just check ID = 1 for demo (or you can expand this)
    if (id === '1') {
      sessionStorage.setItem('role', 'admin');
      sessionStorage.setItem('userId', id);
      window.location.href = 'admin.html';
    } else {
      errEl.classList.remove('hidden'); errEl.textContent = 'Invalid Admin ID.';
    }
  } else {
    // Employee: verify against database
    const result = await req('checkEmployee', { emp_id: id });
    if (result.success) {
      sessionStorage.setItem('role', 'employee');
      sessionStorage.setItem('userId', id);
      sessionStorage.setItem('empName', result.name);
      window.location.href = 'employee.html';
    } else {
      errEl.classList.remove('hidden'); errEl.textContent = 'Employee ID not found.';
    }
  }
}

// Allow Enter key on login
document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('user-id');
  if (input) input.addEventListener('keypress', e => { if (e.key === 'Enter') login(); });
});

// ── Section switcher ────────────────────────────
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('section-' + name).classList.add('active');
  event.currentTarget.classList.add('active');
}

// ── ADMIN ───────────────────────────────────────
async function initAdmin() {
  await loadAdminTasks();
  await loadAssignSection();
  await loadEmployees();
  // Set today's date as default
  const dateInput = document.getElementById('assign-date');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
}

async function loadAdminTasks() {
  const data = await req('getAllTasks');
  const tbody = document.getElementById('tasks-tbody');
  if (!tbody) return;

  // Stats
  const tasks = data.tasks || [];
  document.getElementById('stat-total').textContent    = tasks.length;
  document.getElementById('stat-done').textContent     = tasks.filter(t => t.Status === 'Done').length;
  document.getElementById('stat-progress').textContent = tasks.filter(t => t.Status === 'In Progress').length;
  document.getElementById('stat-pending').textContent  = tasks.filter(t => t.Status === 'Pending').length;

  if (!tasks.length) { tbody.innerHTML = '<tr><td colspan="7" class="loading-cell">No tasks found.</td></tr>'; return; }

  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td><span style="font-family:var(--mono);color:var(--text-sub)">#${t.Task_ID}</span></td>
      <td><strong>${t.Title}</strong></td>
      <td>${t.Project_Name || '–'}</td>
      <td>${t.Deadline}</td>
      <td>${priorityBadge(t.Priority)}</td>
      <td>${statusBadge(t.Status)}</td>
      <td>${t.Assigned || '–'}</td>
    </tr>
  `).join('');
}

async function loadAssignSection() {
  const [empData, taskData, assignData] = await Promise.all([
    req('getEmployees'), req('getAllTasks'), req('getAssignments')
  ]);

  // Populate employee dropdown
  const empSel = document.getElementById('assign-emp');
  if (empSel) {
    empSel.innerHTML = '<option value="">Select employee...</option>' +
      (empData.employees || []).map(e => `<option value="${e.Emp_ID}">${e.First_Name} ${e.Last_Name}</option>`).join('');
  }

  // Populate task dropdown
  const taskSel = document.getElementById('assign-task');
  if (taskSel) {
    taskSel.innerHTML = '<option value="">Select task...</option>' +
      (taskData.tasks || []).map(t => `<option value="${t.Task_ID}">${t.Title}</option>`).join('');
  }

  // Assignments table
  const tbody = document.getElementById('assignments-tbody');
  if (tbody) {
    const assignments = assignData.assignments || [];
    if (!assignments.length) { tbody.innerHTML = '<tr><td colspan="5" class="loading-cell">No assignments yet.</td></tr>'; return; }
    tbody.innerHTML = assignments.map(a => `
      <tr>
        <td><span style="font-family:var(--mono);color:var(--text-sub)">#${a.Ass_ID}</span></td>
        <td>${a.Emp_Name}</td>
        <td>${a.Task_Title}</td>
        <td>${a.Ass_Date}</td>
        <td>${a.Notes || '–'}</td>
      </tr>
    `).join('');
  }
}

async function assignTask() {
  const emp_id  = document.getElementById('assign-emp').value;
  const task_id = document.getElementById('assign-task').value;
  const date    = document.getElementById('assign-date').value;
  const notes   = document.getElementById('assign-notes').value;

  if (!emp_id || !task_id || !date) {
    showMsg('assign-error', 'error', 'Please select an employee, task, and date.');
    return;
  }

  const result = await req('assignTask', { emp_id, task_id, ass_date: date, notes });
  if (result.success) {
    showMsg('assign-success', 'success', 'Task assigned successfully!');
    document.getElementById('assign-notes').value = '';
    await loadAssignSection();
  } else {
    showMsg('assign-error', 'error', result.error || 'Something went wrong.');
  }
}

async function loadEmployees() {
  const data = await req('getEmployees');
  const tbody = document.getElementById('employees-tbody');
  if (!tbody) return;
  const emps = data.employees || [];
  if (!emps.length) { tbody.innerHTML = '<tr><td colspan="5" class="loading-cell">No employees found.</td></tr>'; return; }
  tbody.innerHTML = emps.map(e => `
    <tr>
      <td><span style="font-family:var(--mono);color:var(--text-sub)">#${e.Emp_ID}</span></td>
      <td>${e.First_Name} ${e.Last_Name}</td>
      <td>${e.Email}</td>
      <td>${e.Job_Title || '–'}</td>
      <td>${e.Dept_Name || '–'}</td>
    </tr>
  `).join('');
}

// ── EMPLOYEE ────────────────────────────────────
async function initEmployee() {
  const empId   = sessionStorage.getItem('userId');
  const empName = sessionStorage.getItem('empName') || 'Employee';

  // Set name in header
  const nameEl = document.getElementById('emp-name-header');
  const initEl = document.getElementById('emp-initial');
  if (nameEl) nameEl.textContent = empName;
  if (initEl) initEl.textContent = empName.charAt(0).toUpperCase();

  await loadMyTasks(empId);
  await loadMyProfile(empId);
}

async function loadMyTasks(empId) {
  const data  = await req('getMyTasks', { emp_id: empId });
  const tbody = document.getElementById('emp-tasks-tbody');
  if (!tbody) return;

  const tasks = data.tasks || [];

  // Stats
  document.getElementById('emp-stat-total').textContent    = tasks.length;
  document.getElementById('emp-stat-done').textContent     = tasks.filter(t => t.Status === 'Done').length;
  document.getElementById('emp-stat-progress').textContent = tasks.filter(t => t.Status === 'In Progress').length;
  document.getElementById('emp-stat-pending').textContent  = tasks.filter(t => t.Status === 'Pending').length;

  if (!tasks.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="loading-cell">No tasks assigned to you yet.</td></tr>';
    return;
  }

  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td><strong>${t.Title}</strong></td>
      <td>${t.Project_Name || '–'}</td>
      <td>${t.Deadline}</td>
      <td>${priorityBadge(t.Priority)}</td>
      <td>${statusBadge(t.Status)}</td>
      <td>
        <select class="status-select" onchange="updateStatus(${t.Task_ID}, this.value)">
          <option ${t.Status === 'Pending'     ? 'selected' : ''}>Pending</option>
          <option ${t.Status === 'In Progress' ? 'selected' : ''}>In Progress</option>
          <option ${t.Status === 'Done'        ? 'selected' : ''}>Done</option>
        </select>
      </td>
    </tr>
  `).join('');
}

async function updateStatus(taskId, newStatus) {
  const empId  = sessionStorage.getItem('userId');
  const result = await req('updateStatus', { task_id: taskId, status: newStatus });
  const msgEl  = document.getElementById('update-success');
  if (result.success) {
    if (msgEl) { msgEl.classList.remove('hidden'); setTimeout(() => msgEl.classList.add('hidden'), 3000); }
    await loadMyTasks(empId);
  }
}

async function loadMyProfile(empId) {
  const data = await req('getProfile', { emp_id: empId });
  const emp  = data.employee;
  if (!emp) return;

  const fullName = `${emp.First_Name} ${emp.Last_Name}`;
  document.getElementById('profile-name').textContent  = fullName;
  document.getElementById('profile-email').textContent = emp.Email;
  document.getElementById('profile-job').textContent   = emp.Job_Title || '–';
  document.getElementById('profile-dept').textContent  = emp.Dept_Name || '–';
  document.getElementById('profile-id').textContent    = emp.Emp_ID;
  document.getElementById('profile-initial').textContent = fullName.charAt(0).toUpperCase();
}
