<?php
/* =============================================
   api.php – Handles all AJAX requests
   ============================================= */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'db.php';

// Read incoming JSON
$input  = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';

switch ($action) {

    // ── Check if employee exists (login) ──────────
    case 'checkEmployee':
        $id   = intval($input['emp_id']);
        $stmt = $pdo->prepare('SELECT Emp_ID, First_Name, Last_Name FROM Employee WHERE Emp_ID = ?');
        $stmt->execute([$id]);
        $emp  = $stmt->fetch();
        if ($emp) {
            echo json_encode(['success' => true, 'name' => $emp['First_Name'] . ' ' . $emp['Last_Name']]);
        } else {
            echo json_encode(['success' => false]);
        }
        break;

    // ── Get all tasks (admin view) ─────────────────
    case 'getAllTasks':
        $stmt = $pdo->query('
            SELECT t.Task_ID, t.Title, t.Deadline, t.Priority, t.Status,
                   p.Project_Name,
                   GROUP_CONCAT(CONCAT(e.First_Name, " ", e.Last_Name) SEPARATOR ", ") AS Assigned
            FROM Task t
            LEFT JOIN Project p ON t.Project_ID = p.Project_ID
            LEFT JOIN Task_Assignment ta ON t.Task_ID = ta.Task_ID
            LEFT JOIN Employee e ON ta.Emp_ID = e.Emp_ID
            GROUP BY t.Task_ID
            ORDER BY t.Deadline ASC
        ');
        echo json_encode(['tasks' => $stmt->fetchAll()]);
        break;

    // ── Get all employees ──────────────────────────
    case 'getEmployees':
        $stmt = $pdo->query('
            SELECT e.Emp_ID, e.First_Name, e.Last_Name, e.Email, e.Job_Title,
                   d.Dept_Name
            FROM Employee e
            LEFT JOIN Department d ON e.Dept_ID = d.Dept_ID
            ORDER BY e.Emp_ID
        ');
        echo json_encode(['employees' => $stmt->fetchAll()]);
        break;

    // ── Get all assignments ────────────────────────
    case 'getAssignments':
        $stmt = $pdo->query('
            SELECT ta.Ass_ID, ta.Ass_Date, ta.Notes,
                   CONCAT(e.First_Name, " ", e.Last_Name) AS Emp_Name,
                   t.Title AS Task_Title
            FROM Task_Assignment ta
            JOIN Employee e ON ta.Emp_ID = e.Emp_ID
            JOIN Task t ON ta.Task_ID = t.Task_ID
            ORDER BY ta.Ass_ID DESC
        ');
        echo json_encode(['assignments' => $stmt->fetchAll()]);
        break;

    // ── Assign a task to an employee ───────────────
    case 'assignTask':
        $emp_id   = intval($input['emp_id']);
        $task_id  = intval($input['task_id']);
        $ass_date = $input['ass_date'];
        $notes    = $input['notes'] ?? '';

        // Get next Ass_ID
        $maxStmt = $pdo->query('SELECT MAX(Ass_ID) AS max_id FROM Task_Assignment');
        $maxRow  = $maxStmt->fetch();
        $newId   = ($maxRow['max_id'] ?? 0) + 1;

        $stmt = $pdo->prepare('
            INSERT INTO Task_Assignment (Ass_ID, Ass_Date, Notes, Emp_ID, Task_ID)
            VALUES (?, ?, ?, ?, ?)
        ');
        $stmt->execute([$newId, $ass_date, $notes, $emp_id, $task_id]);
        echo json_encode(['success' => true]);
        break;

    // ── Get tasks for a specific employee ──────────
    case 'getMyTasks':
        $empId = intval($input['emp_id']);
        $stmt  = $pdo->prepare('
            SELECT t.Task_ID, t.Title, t.Deadline, t.Priority, t.Status,
                   p.Project_Name
            FROM Task t
            JOIN Task_Assignment ta ON t.Task_ID = ta.Task_ID
            LEFT JOIN Project p ON t.Project_ID = p.Project_ID
            WHERE ta.Emp_ID = ?
            ORDER BY t.Deadline ASC
        ');
        $stmt->execute([$empId]);
        echo json_encode(['tasks' => $stmt->fetchAll()]);
        break;

    // ── Update task status (by employee) ───────────
    case 'updateStatus':
        $taskId = intval($input['task_id']);
        $status = $input['status'];

        // Validate allowed values
        $allowed = ['Pending', 'In Progress', 'Done'];
        if (!in_array($status, $allowed)) {
            echo json_encode(['success' => false, 'error' => 'Invalid status.']);
            break;
        }

        $stmt = $pdo->prepare('UPDATE Task SET Status = ? WHERE Task_ID = ?');
        $stmt->execute([$status, $taskId]);
        echo json_encode(['success' => true]);
        break;

    // ── Get employee profile ───────────────────────
    case 'getProfile':
        $empId = intval($input['emp_id']);
        $stmt  = $pdo->prepare('
            SELECT e.Emp_ID, e.First_Name, e.Last_Name, e.Email, e.Job_Title,
                   d.Dept_Name
            FROM Employee e
            LEFT JOIN Department d ON e.Dept_ID = d.Dept_ID
            WHERE e.Emp_ID = ?
        ');
        $stmt->execute([$empId]);
        echo json_encode(['employee' => $stmt->fetch()]);
        break;

    default:
        echo json_encode(['error' => 'Unknown action: ' . $action]);
        break;
}
