export interface ClientNote {
  id: string;
  label: string; 
  content: string;
  timestamp: string;
  attachments?: { name: string; size: number; type: string }[]; // New attachment field
}

export interface BRD {
  content: string;
  version: number;
  lastUpdated: string;
  isLocked: boolean;
}

export enum TaskStatus {
  TODO = 'To Do',
  IN_PROGRESS = 'In Progress',
  DONE = 'Done'
}

export enum Priority {
  HIGH = 'High',
  MEDIUM = 'Medium',
  LOW = 'Low'
}

export interface Subtask {
  id: string;
  title: string;
  isCompleted: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assignee: string; 
  status: TaskStatus;
  priority: Priority;
  startDate: string;
  endDate: string;
  estimatedHours: number;
  attachments?: { name: string; size: number; type: string }[]; // Added attachments
  subtasks?: Subtask[];
}

export interface TestScript {
  id: string;
  taskId: string;
  title: string;
  steps: string[];
  expectedResult: string;
  status: 'Pass' | 'Fail' | 'Pending';
}

export interface Issue {
  id: string;
  linkedTaskId?: string; 
  title: string;
  description: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'Resolved';
  reportedBy: string;
  createdAt: string;
}

export interface UATSession {
  id: string;
  title: string;
  date: string;
  time: string;
  attendees: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  notes: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: 'PM' | 'Developer' | 'QA';
}

export interface AppSettings {
  team: TeamMember[];
  telegramToken: string;
  telegramChatId: string;
  geminiApiKey: string;
  theme: 'dark' | 'light';
}

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  clientNotes: ClientNote[];
  brd: BRD;
  tasks: Task[];
  testScripts: TestScript[];
  issues: Issue[];
  uatSessions: UATSession[]; // Added UAT Sessions
}

export interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface AppState {
  projects: Project[];
  activeProjectId: string | null;
  settings: AppSettings;
}