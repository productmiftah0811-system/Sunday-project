import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { 
  Menu, FileText, CheckSquare, Clock, ShieldCheck, AlertCircle, Settings, 
  Plus, Trash2, Moon, Sun, Save, Play, User, Send, ChevronRight, Folder, ArrowLeft, LayoutGrid, X,
  MoreVertical, Edit3, Calendar, Search, Filter, BarChart2, PieChart, Activity, Link as LinkIcon, Tag, UploadCloud, File, AlertTriangle, CheckCircle, Users, ClipboardCheck
} from 'lucide-react';
import { 
  AppState, Project, ClientNote, Task, Issue, AppSettings, TeamMember, TaskStatus, TestScript, BRD, Priority, Notification, Subtask, UATSession
} from './types';
import * as GeminiService from './services/geminiService';

// --- Context & State ---

const defaultSettings: AppSettings = {
  team: [
    { id: '1', name: 'Dev One', role: 'Developer' },
    { id: '2', name: 'QA One', role: 'QA' },
    { id: '3', name: 'PM One', role: 'PM' }
  ],
  telegramToken: '',
  telegramChatId: '',
  geminiApiKey: '',
  theme: 'dark'
};

const initialProjectState: Omit<Project, 'id' | 'name' | 'description' | 'createdAt'> = {
  clientNotes: [],
  brd: { content: '', version: 1, lastUpdated: new Date().toISOString(), isLocked: false },
  tasks: [],
  testScripts: [],
  issues: [],
  uatSessions: []
};

const initialState: AppState = {
  projects: [],
  activeProjectId: null,
  settings: defaultSettings
};

const ProjectContext = createContext<{
  state: AppState;
  updateState: (updates: Partial<AppState>) => void;
  activeProject: Project | undefined;
  updateActiveProject: (updates: Partial<Project>) => void;
  toggleTheme: () => void;
  notify: (msg: string, type: 'success'|'error'|'info') => void;
}>({
  state: initialState,
  updateState: () => {},
  activeProject: undefined,
  updateActiveProject: () => {},
  toggleTheme: () => {},
  notify: () => {}
});

// --- Helper: Simulated Integration ---
const sendToFatherBot = (type: string, payload: any, token: string) => {
    console.log(`%c[FatherBot Integration] Sending ${type}...`, 'color: #06b6d4; font-weight: bold;');
    console.log('Payload:', payload);
};

// --- Components ---

const NotificationToast = ({ notifications, removeNotification }: { notifications: Notification[], removeNotification: (id: string) => void }) => (
    <div className="fixed top-5 right-5 z-[60] flex flex-col gap-2">
        {notifications.map(n => (
            <div key={n.id} className={`flex items-center gap-3 px-4 py-3 rounded shadow-lg animate-fade-in border-l-4 min-w-[300px] bg-white dark:bg-slate-800 text-slate-800 dark:text-white ${
                n.type === 'success' ? 'border-green-500' : n.type === 'error' ? 'border-red-500' : 'border-blue-500'
            }`}>
                {n.type === 'success' ? <CheckCircle size={20} className="text-green-500"/> : 
                 n.type === 'error' ? <AlertTriangle size={20} className="text-red-500"/> : <Activity size={20} className="text-blue-500"/>}
                <span className="text-sm font-medium">{n.message}</span>
                <button onClick={() => removeNotification(n.id)} className="ml-auto text-slate-400 hover:text-slate-600"><X size={16}/></button>
            </div>
        ))}
    </div>
);

// 1. Neon UI Components
const NeonButton = ({ children, onClick, variant = 'cyan', className = '', disabled = false }: any) => {
  const colors = {
    cyan: 'bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.3)]',
    purple: 'bg-purple-600 hover:bg-purple-500 text-white border border-purple-500/50 shadow-[0_0_10px_rgba(168,85,247,0.3)]',
    green: 'bg-lime-600 hover:bg-lime-500 text-white border border-lime-500/50',
    red: 'bg-red-600 hover:bg-red-500 text-white border border-red-500/50',
    outline: 'bg-transparent border border-slate-600 text-slate-300 hover:border-slate-400 hover:bg-slate-800'
  };
  
  return (
    <button 
      onClick={onClick}
      disabled={disabled}
      className={`px-3 py-1.5 rounded text-sm font-semibold transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${colors[variant as keyof typeof colors]} ${className}`}
    >
      {children}
    </button>
  );
};

const NeonCard = ({ children, className = '' }: any) => (
  <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow ${className}`}>
    {children}
  </div>
);

const Modal = ({ title, onClose, children, footer }: any) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-700 w-full max-w-lg rounded-lg shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-bold dark:text-white">{title}</h3>
                <button onClick={onClose} className="text-slate-500 hover:text-red-500"><X size={20}/></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
                {children}
            </div>
            {footer && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 rounded-b-lg flex justify-end gap-2">
                    {footer}
                </div>
            )}
        </div>
    </div>
);

// 2. View Components

const DashboardView = () => {
    const { activeProject, state, notify } = useContext(ProjectContext);
    const [aiReport, setAiReport] = useState<string>('');
    const [generating, setGenerating] = useState(false);

    if (!activeProject) return null;

    const totalTasks = activeProject.tasks.length;
    const completedTasks = activeProject.tasks.filter(t => t.status === TaskStatus.DONE).length;
    const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
    const criticalIssues = activeProject.issues.filter(i => i.severity === 'Critical' && i.status === 'Open').length;

    const generateReport = async () => {
        setGenerating(true);
        const report = await GeminiService.generateProjectStatusReport(activeProject, state.settings.geminiApiKey);
        setAiReport(report);
        setGenerating(false);
        if (report.includes("Error")) notify("Failed to generate report", "error");
        else notify("Status report generated", "success");
    };

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center pb-4">
                <div>
                    <h2 className="text-3xl font-display font-black text-slate-800 dark:text-white mb-1">Project Dashboard</h2>
                    <p className="text-slate-500 text-sm">Real-time overview of {activeProject.name}.</p>
                </div>
                <NeonButton onClick={generateReport} disabled={generating} variant="purple">
                    <Activity size={16}/> {generating ? 'Analyzing...' : 'Generate AI Status Report'}
                </NeonButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <NeonCard className="border-l-4 border-l-cyan-500 flex items-center justify-between">
                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Progress</p>
                        <h3 className="text-3xl font-bold dark:text-white">{progress}%</h3>
                    </div>
                    <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center text-cyan-500">
                        <BarChart2 size={24}/>
                    </div>
                </NeonCard>

                <NeonCard className="border-l-4 border-l-purple-500 flex items-center justify-between">
                     <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Tasks</p>
                        <h3 className="text-3xl font-bold dark:text-white">{completedTasks} / {totalTasks}</h3>
                    </div>
                     <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-500">
                        <CheckSquare size={24}/>
                    </div>
                </NeonCard>

                 <NeonCard className={`border-l-4 flex items-center justify-between ${criticalIssues > 0 ? 'border-l-red-500 bg-red-50 dark:bg-red-900/10' : 'border-l-green-500'}`}>
                     <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Critical Issues</p>
                        <h3 className={`text-3xl font-bold ${criticalIssues > 0 ? 'text-red-500' : 'text-green-500'}`}>{criticalIssues}</h3>
                    </div>
                     <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                        <AlertCircle size={24}/>
                    </div>
                </NeonCard>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <NeonCard className="col-span-1 md:col-span-2 min-h-[200px] flex flex-col">
                    <h3 className="text-lg font-bold dark:text-white mb-4 flex items-center gap-2">
                        <Activity className="text-purple-500"/> AI Executive Summary
                    </h3>
                    {aiReport ? (
                        <div className="prose dark:prose-invert max-w-none text-sm bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg">
                            <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300">{aiReport}</pre>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                            <p>No report generated.</p>
                            <p className="text-xs">Click "Generate AI Status Report" to analyze project health.</p>
                        </div>
                    )}
                 </NeonCard>
            </div>
        </div>
    );
};

const ClientNotesView = () => {
  const { activeProject, updateActiveProject, notify } = useContext(ProjectContext);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ClientNote | null>(null);
  const [content, setContent] = useState('');
  const [label, setLabel] = useState('');
  const [attachments, setAttachments] = useState<{name:string, size:number, type:string}[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!activeProject) return null;

  const handleOpen = (note?: ClientNote) => {
      if (note) {
          setEditingNote(note);
          setContent(note.content);
          setLabel(note.label || '');
          setAttachments(note.attachments || []);
      } else {
          setEditingNote(null);
          setContent('');
          setLabel('');
          setAttachments([]);
      }
      setModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validation
      const maxSize = 5 * 1024 * 1024; // 5MB
      const allowedTypes = [
          'application/pdf', 
          'application/vnd.ms-excel', 
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
          'text/csv', 
          'image/jpeg', 
          'image/jpg',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' // docx
      ];

      if (file.size > maxSize) {
          notify("File too large. Maximum size is 5MB.", "error");
          e.target.value = ''; // Reset input
          return;
      }

      if (!allowedTypes.includes(file.type)) {
          notify("Invalid file type. Allowed: PDF, Excel, CSV, JPG, Word.", "error");
          e.target.value = '';
          return;
      }

      // Success
      const newAttachment = {
          name: file.name,
          size: file.size,
          type: file.type
      };
      setAttachments([...attachments, newAttachment]);
      notify(`File "${file.name}" attached successfully!`, "success");
      e.target.value = '';
  };

  const handleSave = () => {
    if (!content.trim()) return;

    if (editingNote) {
        // Update
        const updated = activeProject.clientNotes.map(n => n.id === editingNote.id ? { ...n, content, label, attachments } : n);
        updateActiveProject({ clientNotes: updated });
        notify("Note updated.", "success");
    } else {
        // Create
        const note: ClientNote = {
            id: crypto.randomUUID(),
            content,
            label,
            timestamp: new Date().toLocaleString(),
            attachments
        };
        updateActiveProject({ clientNotes: [...activeProject.clientNotes, note] });
        notify("Note created.", "success");
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if(confirm("Delete this note?")) {
        updateActiveProject({ clientNotes: activeProject.clientNotes.filter(n => n.id !== id) });
        notify("Note deleted.", "info");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Client Requirements</h2>
            <p className="text-xs text-slate-500">Backlog of client discussions and requirements.</p>
        </div>
        <NeonButton onClick={() => handleOpen()} variant="cyan"><Plus size={16}/> Add Note</NeonButton>
      </div>

      <div className="grid gap-3">
        {activeProject.clientNotes.map(note => (
          <div key={note.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-lg flex items-start justify-between group hover:border-cyan-500/50 transition-colors shadow-sm">
            <div className="flex-1 pr-4">
                <div className="mb-2 flex gap-2">
                    {note.label && (
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 px-2 py-1 rounded border border-cyan-500/20">
                            {note.label}
                        </span>
                    )}
                    {note.attachments && note.attachments.length > 0 && (
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-1 rounded flex items-center gap-1">
                            <File size={10}/> {note.attachments.length} Files
                        </span>
                    )}
                </div>
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap text-sm">{note.content}</p>
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <Clock size={12}/>
                    <span>{note.timestamp}</span>
                </div>
            </div>
            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                 <button onClick={() => handleOpen(note)} className="p-2 text-slate-500 hover:text-cyan-400 bg-slate-100 dark:bg-slate-800 rounded"><Edit3 size={14} /></button>
                 <button onClick={() => handleDelete(note.id)} className="p-2 text-slate-500 hover:text-red-400 bg-slate-100 dark:bg-slate-800 rounded"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
          <Modal
            title={editingNote ? "Edit Note" : "New Requirement"}
            onClose={() => setModalOpen(false)}
            footer={
                <>
                    <NeonButton onClick={() => setModalOpen(false)} variant="outline">Cancel</NeonButton>
                    <NeonButton onClick={handleSave} variant="cyan">{editingNote ? "Update" : "Save Note"}</NeonButton>
                </>
            }
          >
              <div className="space-y-4">
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Label / Topic</label>
                      <div className="relative">
                          <Tag size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                          <input 
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded pl-10 pr-3 py-2 text-sm focus:ring-1 focus:ring-cyan-500 outline-none dark:text-white"
                            placeholder="e.g. Authentication, Payment, Dashboard"
                            value={label}
                            onChange={e => setLabel(e.target.value)}
                            autoFocus
                        />
                      </div>
                  </div>
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Content</label>
                      <textarea 
                        className="w-full h-40 bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded p-3 text-sm focus:ring-1 focus:ring-cyan-500 outline-none resize-none dark:text-white"
                        placeholder="Enter client details..."
                        value={content}
                        onChange={e => setContent(e.target.value)}
                      />
                  </div>
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Attachments (PDF, Excel, Word, Img - Max 5MB)</label>
                      <div className="flex items-center gap-2">
                          <input 
                             type="file" 
                             ref={fileInputRef}
                             className="hidden" 
                             onChange={handleFileUpload}
                             accept=".pdf,.csv,.xls,.xlsx,.doc,.docx,.jpg,.jpeg"
                          />
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-sm text-slate-600 dark:text-slate-300 transition-colors"
                          >
                              <UploadCloud size={16}/> Upload File
                          </button>
                      </div>
                      {attachments.length > 0 && (
                          <div className="mt-3 space-y-1">
                              {attachments.map((file, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-xs bg-slate-50 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800">
                                      <span className="truncate max-w-[200px] text-slate-700 dark:text-slate-300">{file.name}</span>
                                      <span className="text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              </div>
          </Modal>
      )}
    </div>
  );
};

const BRDView = () => {
  const { activeProject, updateActiveProject, state, notify } = useContext(ProjectContext);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [localContent, setLocalContent] = useState('');

  useEffect(() => {
    if (activeProject) {
        setLocalContent(activeProject.brd.content);
    }
  }, [activeProject?.brd.content, activeProject]);

  if (!activeProject) return null;

  const handleGenerate = async () => {
    setIsGenerating(true);
    const content = await GeminiService.generateBRDFromNotes(activeProject.clientNotes, state.settings.geminiApiKey);
    updateActiveProject({ 
      brd: { ...activeProject.brd, content, lastUpdated: new Date().toISOString() } 
    });
    setLocalContent(content);
    setIsGenerating(false);
    notify("BRD Generated successfully", "success");
  };

  const handleSave = () => {
    updateActiveProject({
      brd: { ...activeProject.brd, content: localContent, lastUpdated: new Date().toISOString() }
    });
    setEditMode(false);
    notify("BRD Saved", "success");
  };

  return (
    <div className="h-full flex flex-col animate-fade-in">
      <div className="flex justify-between items-center mb-6 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Business Requirement Document</h2>
            <p className="text-xs text-slate-500">Official specification generated from notes.</p>
        </div>
        <div className="flex gap-2">
          {editMode ? (
            <NeonButton onClick={handleSave} variant="green"><Save size={16} className="mr-2 inline" /> Save</NeonButton>
          ) : (
            <NeonButton onClick={() => setEditMode(true)} variant="outline"><Edit3 size={16} className="mr-2"/> Edit</NeonButton>
          )}
          <NeonButton onClick={handleGenerate} disabled={isGenerating || activeProject.clientNotes.length === 0} variant="purple">
            <Play size={16} className="mr-2"/> {isGenerating ? 'AI Generating...' : 'Generate with AI'}
          </NeonButton>
        </div>
      </div>

      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-sm flex flex-col overflow-hidden">
        {activeProject.brd.content ? (
          editMode ? (
            <textarea 
              value={localContent}
              onChange={(e) => setLocalContent(e.target.value)}
              className="w-full h-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-300 p-6 rounded font-mono text-sm border-none focus:ring-0 resize-none outline-none"
            />
          ) : (
            <div className="prose dark:prose-invert max-w-none overflow-y-auto p-12 bg-white dark:bg-[#1a1a1a]">
               {/* Medium Style Container */}
              <div 
                className="font-serif text-lg leading-relaxed text-slate-800 dark:text-slate-200 max-w-3xl mx-auto"
                dangerouslySetInnerHTML={{ __html: activeProject.brd.content }}
              />
            </div>
          )
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <FileText size={48} className="mb-4 opacity-20" />
            <p>No BRD generated yet.</p>
            <p className="text-sm">Collect notes first, then click Generate.</p>
          </div>
        )}
      </div>
    </div>
  );
};

const TaskView = () => {
  const { state, activeProject, updateActiveProject, notify } = useContext(ProjectContext);
  const [isGenerating, setIsGenerating] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<Partial<Task>>({
      title: '', description: '', assignee: 'Unassigned', status: TaskStatus.TODO, priority: Priority.MEDIUM, estimatedHours: 4, subtasks: [], attachments: []
  });

  if (!activeProject) return null;

  const handleGenerateTasks = async () => {
    setIsGenerating(true);
    const devs = state.settings.team.filter(m => m.role === 'Developer').map(m => m.name);
    const tasks = await GeminiService.generateTasksFromBRD(activeProject.brd.content, devs, state.settings.geminiApiKey);
    updateActiveProject({ tasks });
    setIsGenerating(false);
    notify(`Generated ${tasks.length} tasks`, "success");
  };

  const openModal = (task?: Task, status: TaskStatus = TaskStatus.TODO) => {
      setNewSubtaskTitle('');
      if (task) {
          setEditingTask(task);
          setFormData(task);
      } else {
          setEditingTask(null);
          setFormData({ 
              title: '', 
              description: '', 
              assignee: 'Unassigned', 
              status: status,
              priority: Priority.MEDIUM,
              startDate: new Date().toISOString().split('T')[0],
              endDate: new Date().toISOString().split('T')[0],
              estimatedHours: 4,
              subtasks: [],
              attachments: []
            });
      }
      setModalOpen(true);
  };

  const handleSave = () => {
      if (!formData.title) return;
      
      let newTasks = [];
      if (editingTask) {
          newTasks = activeProject.tasks.map(t => t.id === editingTask.id ? { ...t, ...formData } as Task : t);
          notify("Task updated", "success");
      } else {
          const newTask: Task = {
              id: crypto.randomUUID(),
              ...formData as Task
          };
          newTasks = [...activeProject.tasks, newTask];
          notify("Task created", "success");
      }
      
      updateActiveProject({ tasks: newTasks });
      setModalOpen(false);
  };

  const handleDelete = () => {
      if (editingTask && confirm("Delete this task?")) {
          updateActiveProject({ tasks: activeProject.tasks.filter(t => t.id !== editingTask.id) });
          setModalOpen(false);
          notify("Task deleted", "info");
      }
  };

  // Subtask Management
  const addSubtask = () => {
      if (!newSubtaskTitle.trim()) return;
      const newSubtask: Subtask = {
          id: crypto.randomUUID(),
          title: newSubtaskTitle,
          isCompleted: false
      };
      setFormData(prev => ({ ...prev, subtasks: [...(prev.subtasks || []), newSubtask] }));
      setNewSubtaskTitle('');
  };

  const deleteSubtask = (id: string) => {
      setFormData(prev => ({ ...prev, subtasks: prev.subtasks?.filter(s => s.id !== id) }));
  };

  const toggleSubtask = (id: string) => {
      setFormData(prev => {
          const updatedSubtasks = prev.subtasks?.map(s => s.id === id ? { ...s, isCompleted: !s.isCompleted } : s);
          return { ...prev, subtasks: updatedSubtasks };
      });
  };

  // File Upload Logic for Task
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const maxSize = 5 * 1024 * 1024; // 5MB
      const allowedTypes = ['application/pdf', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', 'image/jpeg', 'image/jpg', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

      if (file.size > maxSize) {
          notify("File too large. Max 5MB.", "error");
          e.target.value = ''; return;
      }
      if (!allowedTypes.includes(file.type)) {
          notify("Invalid file type.", "error");
          e.target.value = ''; return;
      }

      const newAttachment = { name: file.name, size: file.size, type: file.type };
      setFormData(prev => ({ ...prev, attachments: [...(prev.attachments || []), newAttachment] }));
      notify("File attached to task.", "success");
      e.target.value = '';
  };

  // Drag & Drop Logic
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
      e.dataTransfer.setData("taskId", taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, newStatus: TaskStatus) => {
      e.preventDefault();
      const taskId = e.dataTransfer.getData("taskId");
      const task = activeProject.tasks.find(t => t.id === taskId);
      
      if (task && task.status !== newStatus) {
          const updatedTasks = activeProject.tasks.map(t => 
              t.id === taskId ? { ...t, status: newStatus } : t
          );
          updateActiveProject({ tasks: updatedTasks });
          
          if (newStatus === TaskStatus.DONE && state.settings.telegramToken) {
              sendToFatherBot("Task Completed", {
                 chat_id: state.settings.telegramChatId,
                 text: `✅ Task Completed: ${task.title}`
             }, state.settings.telegramToken);
          }
      }
  };

  const KanbanColumn = ({ status, title }: { status: TaskStatus, title: string }) => {
      const tasks = activeProject.tasks.filter(t => t.status === status);
      return (
          <div 
            className="flex-1 min-w-[300px] bg-slate-100 dark:bg-slate-900/50 rounded-lg p-3 flex flex-col h-full border border-slate-200 dark:border-slate-800"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, status)}
          >
              <div className="flex justify-between items-center mb-3 px-1">
                  <h4 className="font-bold text-xs uppercase text-slate-500 tracking-wider">{title} <span className="ml-2 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-400">{tasks.length}</span></h4>
                  <button onClick={() => openModal(undefined, status)} className="text-slate-400 hover:text-cyan-500"><Plus size={16}/></button>
              </div>
              <div className="space-y-3 overflow-y-auto flex-1 pr-1 custom-scrollbar">
                  {tasks.map(task => (
                      <div 
                        key={task.id} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onClick={() => openModal(task)}
                        className="bg-white dark:bg-slate-800 p-4 rounded shadow-sm border border-slate-200 dark:border-slate-700 hover:border-cyan-500 hover:shadow-md transition-all cursor-pointer group active:cursor-grabbing"
                      >
                          <div className="flex justify-between items-start mb-2 gap-2">
                              <h5 className="font-semibold text-sm text-slate-800 dark:text-slate-200 line-clamp-2">{task.title}</h5>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                                  task.priority === Priority.HIGH ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                                  task.priority === Priority.MEDIUM ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400' :
                                  'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                              }`}>
                                  {task.priority || 'Low'}
                              </span>
                          </div>
                          <div className="flex justify-between items-center mt-3">
                              <div className="flex items-center gap-3">
                                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${task.assignee === 'Unassigned' ? 'bg-slate-400' : 'bg-indigo-500'}`}>
                                      {task.assignee.charAt(0)}
                                  </div>
                                  <span className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded">
                                      <Clock size={12}/> {task.estimatedHours}h
                                  </span>
                              </div>
                              
                              <div className="flex gap-2">
                                  {task.attachments && task.attachments.length > 0 && (
                                     <div className="flex items-center gap-1 text-xs text-slate-500">
                                        <File size={12}/> {task.attachments.length}
                                     </div>
                                  )}
                                  {task.subtasks && task.subtasks.length > 0 && (
                                     <div className="flex items-center gap-1 text-xs text-slate-500">
                                        <CheckSquare size={12}/>
                                        <span>{task.subtasks.filter(t => t.isCompleted).length}/{task.subtasks.length}</span>
                                     </div>
                                  )}
                              </div>
                          </div>
                      </div>
                  ))}
                  {tasks.length === 0 && (
                      <div className="h-20 border-2 border-dashed border-slate-300 dark:border-slate-800 rounded flex items-center justify-center text-xs text-slate-400">
                          Empty
                      </div>
                  )}
              </div>
          </div>
      )
  };

  return (
    <div className="h-full flex flex-col animate-fade-in overflow-hidden">
      <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
        <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Board</h2>
            <p className="text-xs text-slate-500">Manage tasks and development status.</p>
        </div>
        <div className="flex gap-2">
            <NeonButton onClick={() => openModal(undefined, TaskStatus.TODO)} variant="outline">
                <Plus size={16}/> Create Ticket
            </NeonButton>
            <NeonButton onClick={handleGenerateTasks} disabled={isGenerating || !activeProject.brd.content} variant="purple">
                <Play size={16}/> {isGenerating ? 'AI Planning...' : 'Generate Tasks'}
            </NeonButton>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto pb-4">
          <div className="flex gap-4 h-full min-w-full">
            <KanbanColumn title="To Do" status={TaskStatus.TODO} />
            <KanbanColumn title="In Progress" status={TaskStatus.IN_PROGRESS} />
            <KanbanColumn title="Done" status={TaskStatus.DONE} />
          </div>
      </div>

      {modalOpen && (
          <Modal
            title={editingTask ? "Edit Task" : "Create Issue"}
            onClose={() => setModalOpen(false)}
            footer={
                <div className="flex w-full justify-between">
                    {editingTask ? (
                        <button onClick={handleDelete} className="text-red-500 hover:underline text-sm font-bold px-2">Delete</button>
                    ) : <div/>}
                    <div className="flex gap-2">
                        <NeonButton onClick={() => setModalOpen(false)} variant="outline">Cancel</NeonButton>
                        <NeonButton onClick={handleSave} variant="cyan">Save Changes</NeonButton>
                    </div>
                </div>
            }
          >
              <div className="space-y-4">
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Title</label>
                      <input 
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white focus:ring-1 focus:ring-cyan-500"
                        value={formData.title}
                        onChange={e => setFormData({...formData, title: e.target.value})}
                      />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                          <select 
                             className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                             value={formData.status}
                             onChange={e => setFormData({...formData, status: e.target.value as TaskStatus})}
                          >
                              {Object.values(TaskStatus).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                      </div>
                      <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Priority</label>
                          <select 
                             className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                             value={formData.priority}
                             onChange={e => setFormData({...formData, priority: e.target.value as Priority})}
                          >
                              {Object.values(Priority).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                      </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                       <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Assignee</label>
                          <select 
                             className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                             value={formData.assignee}
                             onChange={e => setFormData({...formData, assignee: e.target.value})}
                          >
                              <option value="Unassigned">Unassigned</option>
                              {state.settings.team.filter(t => t.role === 'Developer').map(d => (
                                  <option key={d.id} value={d.name}>{d.name}</option>
                              ))}
                          </select>
                      </div>
                       <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Est. Hours</label>
                          <input type="number"
                             className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                             value={formData.estimatedHours}
                             onChange={e => setFormData({...formData, estimatedHours: Number(e.target.value)})}
                          />
                      </div>
                  </div>
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
                      <textarea 
                        className="w-full h-32 bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white focus:ring-1 focus:ring-cyan-500 resize-none"
                        value={formData.description}
                        onChange={e => setFormData({...formData, description: e.target.value})}
                      />
                  </div>

                  {/* Attachment Section */}
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Attachments</label>
                      <div className="flex items-center gap-2 mb-2">
                          <input 
                             type="file" 
                             ref={fileInputRef}
                             className="hidden" 
                             onChange={handleFileUpload}
                             accept=".pdf,.csv,.xls,.xlsx,.doc,.docx,.jpg,.jpeg"
                          />
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-sm text-slate-600 dark:text-slate-300 transition-colors"
                          >
                              <UploadCloud size={16}/> Upload File
                          </button>
                      </div>
                      {formData.attachments && formData.attachments.length > 0 && (
                          <div className="space-y-1">
                              {formData.attachments.map((file, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-xs bg-slate-50 dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                                      <span className="truncate max-w-[200px] text-slate-700 dark:text-slate-300">{file.name}</span>
                                      <span className="text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>

                  {/* Subtask Section */}
                  <div className="bg-slate-100 dark:bg-slate-900/50 p-3 rounded border border-slate-200 dark:border-slate-800">
                    <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Subtasks</label>
                    <div className="flex gap-2 mb-3">
                        <input 
                            className="flex-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-sm dark:text-white outline-none focus:ring-1 focus:ring-cyan-500"
                            placeholder="Add a new subtask..."
                            value={newSubtaskTitle}
                            onChange={e => setNewSubtaskTitle(e.target.value)}
                            onKeyDown={(e) => { if(e.key === 'Enter') addSubtask(); }}
                        />
                        <button 
                            onClick={addSubtask} 
                            className="bg-cyan-600 text-white p-1.5 rounded hover:bg-cyan-500"
                        >
                            <Plus size={18}/>
                        </button>
                    </div>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                        {formData.subtasks?.length === 0 && <p className="text-xs text-slate-400 italic">No subtasks yet.</p>}
                        {formData.subtasks?.map(st => (
                            <div key={st.id} className="flex items-center gap-2 group bg-white dark:bg-slate-800 p-2 rounded shadow-sm">
                                <button onClick={() => toggleSubtask(st.id)} className={`text-slate-400 hover:text-cyan-500 ${st.isCompleted ? 'text-green-500' : ''}`}>
                                    {st.isCompleted ? <CheckCircle size={16}/> : <CheckSquare size={16}/>}
                                </button>
                                <span className={`flex-1 text-sm ${st.isCompleted ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}>{st.title}</span>
                                <button onClick={() => deleteSubtask(st.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <X size={14}/>
                                </button>
                            </div>
                        ))}
                    </div>
                  </div>
              </div>
          </Modal>
      )}
    </div>
  );
};

const TestScriptView = () => {
    const { activeProject, updateActiveProject, state, notify } = useContext(ProjectContext);
    const [isGenerating, setIsGenerating] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingScript, setEditingScript] = useState<TestScript | null>(null);
    const [formData, setFormData] = useState<Partial<TestScript>>({});

    if (!activeProject) return null;

    const handleGenerate = async () => {
        setIsGenerating(true);
        const scripts = await GeminiService.generateTestScriptsFromTasks(activeProject.tasks, state.settings.geminiApiKey);
        updateActiveProject({ testScripts: scripts });
        setIsGenerating(false);
        notify(`Generated ${scripts.length} test cases`, "success");
    };

    const handleOpen = (script?: TestScript) => {
        if(script) {
            setEditingScript(script);
            setFormData(script);
        } else {
            setEditingScript(null);
            setFormData({ title: '', steps: [], expectedResult: '', status: 'Pending', taskId: '' });
        }
        setModalOpen(true);
    }

    const handleSave = () => {
        if (!editingScript) return;
        
        // Update Test Script
        const updatedScripts = activeProject.testScripts.map(s => s.id === editingScript.id ? { ...s, ...formData } as TestScript : s);
        let updatedIssues = [...activeProject.issues];

        // LOGIC: If Status is FAIL, create an ISSUE
        if (formData.status === 'Fail' && editingScript.status !== 'Fail') {
            const newIssue: Issue = {
                id: crypto.randomUUID(),
                title: `[Test Fail] ${formData.title}`,
                description: `Test Case Failed.\nExpected: ${formData.expectedResult}\nSteps:\n${formData.steps?.join('\n')}`,
                severity: 'High',
                status: 'Open',
                reportedBy: 'QA',
                linkedTaskId: editingScript.taskId,
                createdAt: new Date().toLocaleDateString()
            };
            updatedIssues.push(newIssue);
            notify("Test Failed. Issue created automatically.", "error");
        } else {
            notify("Test script updated", "success");
        }

        updateActiveProject({ testScripts: updatedScripts, issues: updatedIssues });
        setModalOpen(false);
    }

    const handleDelete = (id: string) => {
        if(confirm("Delete script?")) {
            updateActiveProject({ testScripts: activeProject.testScripts.filter(s => s.id !== id) });
        }
    }

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">QA / Test Scripts</h2>
                    <p className="text-xs text-slate-500">Test cases generated from development tasks.</p>
                </div>
                <NeonButton onClick={handleGenerate} disabled={isGenerating || activeProject.tasks.length === 0} variant="cyan">
                   <Play size={16}/> {isGenerating ? 'Generating...' : 'Generate from Tasks'}
                </NeonButton>
            </div>

            <div className="grid gap-4">
                {activeProject.testScripts.map(script => (
                    <div key={script.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-sm hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="font-bold text-lg dark:text-white">{script.title}</h3>
                                <div className="text-xs text-slate-400 mt-1 flex gap-2">
                                    <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">Ref: {script.taskId.substring(0,8)}</span>
                                    <span className={`px-2 py-0.5 rounded font-bold ${
                                        script.status === 'Pass' ? 'text-green-500 bg-green-500/10' : 
                                        script.status === 'Fail' ? 'text-red-500 bg-red-500/10' : 
                                        'text-yellow-500 bg-yellow-500/10'
                                    }`}>{script.status}</span>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => handleOpen(script)} className="text-slate-400 hover:text-cyan-500 p-1"><Edit3 size={16}/></button>
                                <button onClick={() => handleDelete(script.id)} className="text-slate-400 hover:text-red-500 p-1"><Trash2 size={16}/></button>
                            </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-4 text-sm">
                            <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded">
                                <h4 className="text-xs uppercase text-slate-500 font-bold mb-2">Test Steps</h4>
                                <ul className="list-decimal list-inside text-slate-600 dark:text-slate-300 space-y-1 pl-1">
                                    {script.steps.map((step, i) => <li key={i}>{step}</li>)}
                                </ul>
                            </div>
                             <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded h-full">
                                <h4 className="text-xs uppercase text-slate-500 font-bold mb-2">Expected Result</h4>
                                <p className="text-slate-600 dark:text-slate-300">{script.expectedResult}</p>
                            </div>
                        </div>
                    </div>
                ))}
                {activeProject.testScripts.length === 0 && (
                    <div className="text-center py-20 text-slate-500 bg-slate-100 dark:bg-slate-900/50 rounded-lg">
                        No test scripts. Generate them after creating tasks.
                    </div>
                )}
            </div>
             {modalOpen && (
                <Modal
                    title="Edit Test Script"
                    onClose={() => setModalOpen(false)}
                    footer={
                        <>
                             <NeonButton onClick={() => setModalOpen(false)} variant="outline">Cancel</NeonButton>
                             <NeonButton onClick={handleSave} variant="cyan">Save</NeonButton>
                        </>
                    }
                >
                    <div className="space-y-4">
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Title</label>
                             <input className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
                             />
                        </div>
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Result Status</label>
                             <div className="flex gap-2">
                                 {['Pending', 'Pass', 'Fail'].map(s => (
                                     <button key={s} 
                                        onClick={() => setFormData({...formData, status: s as any})}
                                        className={`px-3 py-1 rounded text-xs font-bold border ${
                                            formData.status === s 
                                            ? 'bg-cyan-500 text-white border-cyan-500' 
                                            : 'border-slate-700 text-slate-500'
                                        }`}
                                     >{s}</button>
                                 ))}
                             </div>
                        </div>
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Expected Result</label>
                             <textarea className="w-full h-20 bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white resize-none"
                                value={formData.expectedResult} onChange={e => setFormData({...formData, expectedResult: e.target.value})}
                             />
                        </div>
                    </div>
                </Modal>
             )}
        </div>
    )
}

const TimelineView = () => {
    const { activeProject } = useContext(ProjectContext);
    if (!activeProject) return null;

    // Sort tasks by start date
    const sortedTasks = [...activeProject.tasks].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Project Timeline</h2>
                    <p className="text-xs text-slate-500">Chronological view of tasks.</p>
                </div>
            </div>

            <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 space-y-8 py-4">
                {sortedTasks.map((task, idx) => (
                    <div key={task.id} className="relative pl-8">
                        <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${
                            task.status === 'Done' ? 'bg-green-500' : 
                            task.status === 'In Progress' ? 'bg-cyan-500' : 'bg-slate-300'
                        }`}></div>
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div className="flex justify-between items-start mb-2">
                                <h4 className="font-bold text-slate-800 dark:text-white">{task.title}</h4>
                                <span className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">{task.startDate} - {task.endDate}</span>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">{task.description}</p>
                            <div className="flex items-center gap-3 text-xs">
                                <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                                    task.status === 'Done' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'
                                }`}>{task.status}</span>
                                <span className="flex items-center gap-1 text-slate-400"><User size={12}/> {task.assignee}</span>
                            </div>
                        </div>
                    </div>
                ))}
                 {sortedTasks.length === 0 && (
                    <div className="pl-8 text-slate-500 italic">No tasks scheduled yet.</div>
                )}
            </div>
        </div>
    );
};

const IssueView = () => {
    const { activeProject, updateActiveProject, notify } = useContext(ProjectContext);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
    const [formData, setFormData] = useState<Partial<Issue>>({});

    if (!activeProject) return null;

    const handleOpen = (issue?: Issue) => {
        if (issue) {
            setEditingIssue(issue);
            setFormData(issue);
        } else {
            setEditingIssue(null);
            setFormData({
                title: '', description: '', severity: 'Medium', status: 'Open', reportedBy: 'PM'
            });
        }
        setModalOpen(true);
    };

    const handleSave = () => {
        if (!formData.title) return;
        
        let newIssues = [];
        if (editingIssue) {
            newIssues = activeProject.issues.map(i => i.id === editingIssue.id ? { ...i, ...formData } as Issue : i);
            notify("Issue updated", "success");
        } else {
            const newIssue: Issue = {
                id: crypto.randomUUID(),
                createdAt: new Date().toLocaleDateString(),
                ...formData as Issue
            };
            newIssues = [...activeProject.issues, newIssue];
            notify("Issue reported", "error"); // Red notification for issues
        }
        updateActiveProject({ issues: newIssues });
        setModalOpen(false);
    };

    const toggleStatus = (issue: Issue) => {
        const newStatus = issue.status === 'Open' ? 'Resolved' : 'Open';
        const updatedIssues = activeProject.issues.map(i => i.id === issue.id ? { ...i, status: newStatus } : i);
        
        let updatedTestScripts = [...activeProject.testScripts];
        
        // Logic: If Issue is Resolved, find the associated TestScript (if any) and reset it to 'Pending' for re-test.
        if (newStatus === 'Resolved' && issue.linkedTaskId) {
             updatedTestScripts = updatedTestScripts.map(ts => 
                ts.taskId === issue.linkedTaskId ? { ...ts, status: 'Pending' } as TestScript : ts
             );
             notify("Linked Test Script reset to Pending for re-test.", "info");
        }

        updateActiveProject({ issues: updatedIssues, testScripts: updatedTestScripts });
        notify(`Issue marked as ${newStatus}`, newStatus === 'Resolved' ? 'success' : 'info');
    };

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Issue Tracker</h2>
                    <p className="text-xs text-slate-500">Bugs, defects, and improvements.</p>
                </div>
                <NeonButton onClick={() => handleOpen()} variant="red"><AlertCircle size={16}/> Report Issue</NeonButton>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold uppercase text-xs">
                        <tr>
                            <th className="px-4 py-3">Severity</th>
                            <th className="px-4 py-3">Issue</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Reported By</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {activeProject.issues.map(issue => (
                            <tr key={issue.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                                        issue.severity === 'Critical' ? 'bg-red-500 text-white' :
                                        issue.severity === 'High' ? 'bg-orange-500 text-white' :
                                        'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                                    }`}>{issue.severity}</span>
                                </td>
                                <td className="px-4 py-3">
                                    <p className="font-bold text-slate-800 dark:text-slate-200">{issue.title}</p>
                                    <p className="text-xs text-slate-500 truncate max-w-xs">{issue.description}</p>
                                    {issue.linkedTaskId && <span className="text-[10px] text-purple-400">Linked to Task ID: {issue.linkedTaskId.substring(0,8)}</span>}
                                </td>
                                <td className="px-4 py-3">
                                    <button onClick={() => toggleStatus(issue)} className={`px-2 py-1 rounded text-xs font-bold border ${
                                        issue.status === 'Open' 
                                        ? 'border-red-200 text-red-600 bg-red-50 dark:bg-red-900/20 dark:border-red-800' 
                                        : 'border-green-200 text-green-600 bg-green-50 dark:bg-green-900/20 dark:border-green-800'
                                    }`}>
                                        {issue.status}
                                    </button>
                                </td>
                                <td className="px-4 py-3 text-slate-500">{issue.reportedBy}</td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => handleOpen(issue)} className="text-slate-400 hover:text-cyan-500"><Edit3 size={16}/></button>
                                </td>
                            </tr>
                        ))}
                        {activeProject.issues.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No issues reported.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {modalOpen && (
                 <Modal
                    title={editingIssue ? "Edit Issue" : "Report New Issue"}
                    onClose={() => setModalOpen(false)}
                    footer={
                        <>
                             <NeonButton onClick={() => setModalOpen(false)} variant="outline">Cancel</NeonButton>
                             <NeonButton onClick={handleSave} variant="red">Save Issue</NeonButton>
                        </>
                    }
                >
                    <div className="space-y-4">
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Title</label>
                             <input className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
                             />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                             <div>
                                 <label className="block text-xs font-bold text-slate-500 mb-1">Severity</label>
                                 <select className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                    value={formData.severity} onChange={e => setFormData({...formData, severity: e.target.value as any})}
                                 >
                                     {['Low', 'Medium', 'High', 'Critical'].map(s => <option key={s} value={s}>{s}</option>)}
                                 </select>
                             </div>
                             <div>
                                 <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                                 <select className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                    value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}
                                 >
                                     {['Open', 'Resolved'].map(s => <option key={s} value={s}>{s}</option>)}
                                 </select>
                             </div>
                        </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
                             <textarea className="w-full h-24 bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white resize-none"
                                value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})}
                             />
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
};

const UATView = () => {
    const { activeProject, updateActiveProject, notify } = useContext(ProjectContext);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingSession, setEditingSession] = useState<UATSession | null>(null);
    const [formData, setFormData] = useState<Partial<UATSession>>({});

    if (!activeProject) return null;

    const handleOpen = (session?: UATSession) => {
        if (session) {
            setEditingSession(session);
            setFormData(session);
        } else {
            setEditingSession(null);
            setFormData({
                title: 'Sesi UAT Client',
                date: new Date().toISOString().split('T')[0],
                time: '10:00',
                attendees: 'Client, PM',
                status: 'Scheduled',
                notes: ''
            });
        }
        setModalOpen(true);
    };

    const handleSave = () => {
        if (!formData.title) return;
        
        let newSessions = [];
        if (editingSession) {
            newSessions = (activeProject.uatSessions || []).map(s => s.id === editingSession.id ? { ...s, ...formData } as UATSession : s);
            notify("UAT Session updated", "success");
        } else {
            const newSession: UATSession = {
                id: crypto.randomUUID(),
                ...formData as UATSession
            };
            newSessions = [...(activeProject.uatSessions || []), newSession];
            notify("UAT Session scheduled", "success");
        }
        updateActiveProject({ uatSessions: newSessions });
        setModalOpen(false);
    };

    const handleDelete = (id: string) => {
        if (confirm("Delete this session?")) {
            updateActiveProject({ uatSessions: activeProject.uatSessions.filter(s => s.id !== id) });
            notify("Session deleted", "info");
        }
    }

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Jadwal UAT</h2>
                    <p className="text-xs text-slate-500">User Acceptance Testing Schedule.</p>
                </div>
                <NeonButton onClick={() => handleOpen()} variant="purple"><Calendar size={16}/> Schedule Session</NeonButton>
            </div>

            <div className="grid gap-4">
                {(activeProject.uatSessions || []).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map(session => (
                    <div key={session.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-purple-500/50 transition-colors">
                        <div className="flex items-start gap-4">
                            <div className="flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 w-16 h-16 rounded-lg border border-slate-200 dark:border-slate-700">
                                <span className="text-xs font-bold text-slate-500 uppercase">{new Date(session.date).toLocaleString('default', { month: 'short' })}</span>
                                <span className="text-2xl font-bold text-slate-800 dark:text-white">{new Date(session.date).getDate()}</span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg dark:text-white">{session.title}</h3>
                                <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
                                    <span className="flex items-center gap-1"><Clock size={12}/> {session.time}</span>
                                    <span className="flex items-center gap-1"><Users size={12}/> {session.attendees}</span>
                                </div>
                                {session.notes && <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 italic">"{session.notes}"</p>}
                            </div>
                        </div>
                        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                            <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${
                                session.status === 'Completed' ? 'bg-green-100 text-green-600' :
                                session.status === 'Cancelled' ? 'bg-red-100 text-red-600' :
                                'bg-purple-100 text-purple-600'
                            }`}>{session.status}</span>
                            <button onClick={() => handleOpen(session)} className="p-2 text-slate-400 hover:text-cyan-500 bg-slate-50 dark:bg-slate-800 rounded"><Edit3 size={16}/></button>
                            <button onClick={() => handleDelete(session.id)} className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 dark:bg-slate-800 rounded"><Trash2 size={16}/></button>
                        </div>
                    </div>
                ))}
                {(!activeProject.uatSessions || activeProject.uatSessions.length === 0) && (
                    <div className="text-center py-20 text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        <ClipboardCheck size={48} className="mx-auto mb-4 opacity-20"/>
                        <p>No UAT sessions scheduled.</p>
                    </div>
                )}
            </div>

            {modalOpen && (
                 <Modal
                    title={editingSession ? "Edit Session" : "Schedule UAT"}
                    onClose={() => setModalOpen(false)}
                    footer={
                        <>
                             <NeonButton onClick={() => setModalOpen(false)} variant="outline">Cancel</NeonButton>
                             <NeonButton onClick={handleSave} variant="purple">Save Schedule</NeonButton>
                        </>
                    }
                >
                    <div className="space-y-4">
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Title</label>
                             <input className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
                             />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                             <div>
                                 <label className="block text-xs font-bold text-slate-500 mb-1">Date</label>
                                 <input type="date" className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                    value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})}
                                 />
                             </div>
                             <div>
                                 <label className="block text-xs font-bold text-slate-500 mb-1">Time</label>
                                 <input type="time" className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                    value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})}
                                 />
                             </div>
                        </div>
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Attendees</label>
                             <input className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                placeholder="Client Name, PM, Dev..."
                                value={formData.attendees} onChange={e => setFormData({...formData, attendees: e.target.value})}
                             />
                        </div>
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                             <select className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                                value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}
                             >
                                 {['Scheduled', 'Completed', 'Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                             </select>
                        </div>
                        <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1">Notes</label>
                             <textarea className="w-full h-20 bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white resize-none"
                                value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})}
                             />
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    )
}

const ProjectListView = () => {
    const { state, updateState, notify } = useContext(ProjectContext);
    const [isCreating, setIsCreating] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');

    const handleCreate = () => {
        if (!newProjectName.trim()) return;
        const newProject: Project = {
            id: crypto.randomUUID(),
            name: newProjectName,
            description: 'New Project',
            createdAt: new Date().toISOString(),
            ...initialProjectState
        };
        
        updateState({ 
            projects: [...state.projects, newProject],
            activeProjectId: newProject.id 
        });
        setNewProjectName('');
        setIsCreating(false);
        notify("Project created successfully", "success");
    };

    const handleDelete = (e: React.MouseEvent, projectId: string) => {
        e.stopPropagation();
        if(confirm("Delete this project?")) {
            updateState({ projects: state.projects.filter(p => p.id !== projectId) });
            notify("Project deleted", "info");
        }
    }

    return (
        <div className="max-w-4xl mx-auto p-8 animate-fade-in">
             <div className="flex justify-between items-center mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-slate-800 dark:text-white">Your Projects</h2>
                    <p className="text-slate-500">Manage your software development workspace.</p>
                </div>
                <NeonButton onClick={() => setIsCreating(true)} variant="cyan"><Plus size={16}/> New Project</NeonButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {state.projects.map(project => (
                    <div 
                        key={project.id} 
                        onClick={() => updateState({ activeProjectId: project.id })}
                        className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 cursor-pointer hover:shadow-lg hover:border-cyan-500/50 transition-all relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button onClick={(e) => handleDelete(e, project.id)} className="text-slate-400 hover:text-red-500"><Trash2 size={16}/></button>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 mb-4 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-cyan-500/20">
                            {project.name.charAt(0)}
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-1">{project.name}</h3>
                        <p className="text-sm text-slate-500 mb-4 line-clamp-2">{project.description}</p>
                        
                        <div className="flex items-center gap-4 text-xs text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-4">
                            <div className="flex items-center gap-1"><CheckSquare size={14}/> {project.tasks.length} Tasks</div>
                            <div className="flex items-center gap-1"><AlertCircle size={14}/> {project.issues.length} Issues</div>
                        </div>
                    </div>
                ))}
                
                {state.projects.length === 0 && (
                     <div className="col-span-full text-center py-20 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
                        <Folder size={48} className="mx-auto mb-4 opacity-20"/>
                        <p>No projects yet. Create one to get started.</p>
                     </div>
                )}
            </div>

            {isCreating && (
                <Modal 
                    title="Create New Project" 
                    onClose={() => setIsCreating(false)}
                    footer={
                        <>
                            <NeonButton onClick={() => setIsCreating(false)} variant="outline">Cancel</NeonButton>
                            <NeonButton onClick={handleCreate} variant="cyan">Create Project</NeonButton>
                        </>
                    }
                >
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Project Name</label>
                        <input 
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white focus:ring-1 focus:ring-cyan-500"
                            value={newProjectName}
                            onChange={e => setNewProjectName(e.target.value)}
                            placeholder="e.g. E-Commerce Platform"
                            autoFocus
                        />
                    </div>
                </Modal>
            )}
        </div>
    );
}

const SidebarItem = ({ icon: Icon, label, active, onClick }: any) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 group ${
      active
        ? 'bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
    }`}
  >
    <Icon size={18} className={`transition-colors ${active ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`} />
    {label}
  </button>
);

const SettingsView = () => {
    const { state, updateState, notify } = useContext(ProjectContext);
    const [tempToken, setTempToken] = useState(state.settings.telegramToken);
    const [tempChatId, setTempChatId] = useState(state.settings.telegramChatId);
    const [tempApiKey, setTempApiKey] = useState(state.settings.geminiApiKey);

    const handleSaveSettings = () => {
        updateState({ 
            settings: { 
                ...state.settings, 
                telegramToken: tempToken, 
                telegramChatId: tempChatId,
                geminiApiKey: tempApiKey 
            } 
        });
        notify("Settings saved successfully.", "success");
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white">System Settings</h2>
                <NeonButton onClick={handleSaveSettings} variant="cyan"><Save size={16}/> Save Configuration</NeonButton>
            </div>
            
            <div className="grid md:grid-cols-2 gap-8">
                {/* AI Configuration */}
                <section className="space-y-4">
                    <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider">Artificial Intelligence</h3>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4">
                        <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                            <Activity size={20} />
                            <span className="font-bold">Gemini API</span>
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1">API Key</label>
                            <input 
                                type="password" 
                                value={tempApiKey}
                                onChange={e => setTempApiKey(e.target.value)}
                                placeholder="sk-..."
                                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                            />
                             <p className="text-[10px] text-slate-400 mt-1">Required for generating BRD, Tasks, and Test Scripts. Can also be set via Environment Variables.</p>
                        </div>
                    </div>
                </section>

                <section className="space-y-4">
                    <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider">Integrations</h3>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4">
                        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
                            <Send size={20} />
                            <span className="font-bold">FatherBot (Telegram)</span>
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1">Bot Token</label>
                            <input 
                                type="password" 
                                value={tempToken}
                                onChange={e => setTempToken(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1">Chat ID</label>
                             <input 
                                type="text" 
                                value={tempChatId}
                                onChange={e => setTempChatId(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-700 rounded px-3 py-2 text-sm dark:text-white"
                            />
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

// --- App Layout ---

const App = () => {
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('sunday_pm_state_v3');
    return saved ? JSON.parse(saved) : initialState;
  });

  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    localStorage.setItem('sunday_pm_state_v3', JSON.stringify(state));
  }, [state]);

  const notify = (msg: string, type: 'success'|'error'|'info') => {
      const id = crypto.randomUUID();
      setNotifications(prev => [...prev, { id, message: msg, type }]);
      setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 4000);
  };

  const removeNotification = (id: string) => {
      setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const updateState = (updates: Partial<AppState>) => {
    setState(prev => ({ ...prev, ...updates }));
  };

  const activeProject = state.projects.find(p => p.id === state.activeProjectId);

  const updateActiveProject = (updates: Partial<Project>) => {
    if (!state.activeProjectId) return;
    setState(prev => ({
      ...prev,
      projects: prev.projects.map(p => 
        p.id === state.activeProjectId 
        ? { ...p, ...updates } 
        : p
      )
    }));
  };

  const toggleTheme = () => {
    const newTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
    updateState({ settings: { ...state.settings, theme: newTheme } });
  };

  useEffect(() => {
    if (state.settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const [activeTab, setActiveTab] = useState('dashboard');

  const renderContent = () => {
    switch(activeTab) {
      case 'dashboard': return <DashboardView />;
      case 'notes': return <ClientNotesView />;
      case 'brd': return <BRDView />;
      case 'tasks': return <TaskView />;
      case 'timeline': return <TimelineView />; 
      case 'tests': return <TestScriptView />;
      case 'issues': return <IssueView />; 
      case 'uat': return <UATView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  if (!state.activeProjectId) {
    return (
        <ProjectContext.Provider value={{ state, updateState, activeProject, updateActiveProject, toggleTheme, notify }}>
             <NotificationToast notifications={notifications} removeNotification={removeNotification} />
             <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300">
                 <header className="h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 bg-white dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center text-white font-black font-display tracking-tighter">S</div>
                        <span className="font-display font-bold text-xl tracking-tight">SUNDAY</span>
                    </div>
                     <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                        {state.settings.theme === 'dark' ? <Sun size={20}/> : <Moon size={20}/>}
                     </button>
                 </header>
                 <ProjectListView />
             </div>
        </ProjectContext.Provider>
    )
  }

  return (
    <ProjectContext.Provider value={{ state, updateState, activeProject, updateActiveProject, toggleTheme, notify }}>
      <NotificationToast notifications={notifications} removeNotification={removeNotification} />
      <div className="flex h-screen overflow-hidden bg-white dark:bg-slate-950 transition-colors duration-300">
        <aside className="w-64 bg-slate-50 dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800 flex flex-col z-20">
          <div className="h-16 flex items-center px-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center text-white font-black font-display tracking-tighter shadow-lg shadow-cyan-500/20">S</div>
                  <div>
                    <h1 className="font-display font-bold text-lg tracking-tight text-slate-800 dark:text-white leading-none">SUNDAY</h1>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Workspace</span>
                  </div>
              </div>
          </div>
          <div className="p-4">
             <button onClick={() => updateState({ activeProjectId: null })} className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors mb-4 uppercase tracking-wider"><ArrowLeft size={12} /> Switch Project</button>
            <div className="flex items-center gap-3 mb-6 px-2">
                <div className="w-10 h-10 rounded bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold text-xl font-display">{activeProject?.name.charAt(0)}</div>
                <div className="overflow-hidden"><p className="font-bold text-slate-800 dark:text-white truncate text-sm">{activeProject?.name}</p><p className="text-xs text-slate-500 truncate">Software Project</p></div>
            </div>
            <nav className="space-y-0.5 overflow-y-auto max-h-[calc(100vh-250px)] custom-scrollbar pr-1">
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 mt-2">Overview</p>
                <SidebarItem icon={Activity} label="Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
                <SidebarItem icon={FileText} label="Client Notes" active={activeTab === 'notes'} onClick={() => setActiveTab('notes')} />
                <SidebarItem icon={Menu} label="BRD" active={activeTab === 'brd'} onClick={() => setActiveTab('brd')} />
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 mt-6">Development</p>
                <SidebarItem icon={CheckSquare} label="Board" active={activeTab === 'tasks'} onClick={() => setActiveTab('tasks')} />
                <SidebarItem icon={Clock} label="Timeline" active={activeTab === 'timeline'} onClick={() => setActiveTab('timeline')} />
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 mt-6">Quality</p>
                <SidebarItem icon={ShieldCheck} label="Test Scripts" active={activeTab === 'tests'} onClick={() => setActiveTab('tests')} />
                <SidebarItem icon={AlertCircle} label="Issues" active={activeTab === 'issues'} onClick={() => setActiveTab('issues')} />
                <SidebarItem icon={ClipboardCheck} label="Jadwal UAT" active={activeTab === 'uat'} onClick={() => setActiveTab('uat')} />
            </nav>
          </div>
          <div className="mt-auto p-4 border-t border-slate-200 dark:border-slate-800">
            <SidebarItem icon={Settings} label="Project Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
          </div>
        </aside>
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#0f172a]">
           <header className="h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 bg-white dark:bg-[#0f172a]">
              <div className="flex items-center gap-4 text-sm text-slate-500">
                  <span>Projects</span><ChevronRight size={14}/><span>{activeProject?.name}</span><ChevronRight size={14}/>
                  <span className="text-slate-800 dark:text-white font-medium capitalize">{activeTab.replace('-', ' ')}</span>
              </div>
              <div className="flex items-center gap-4">
                   <button onClick={toggleTheme} className="text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors">
                        {state.settings.theme === 'dark' ? <Sun size={20}/> : <Moon size={20}/>}
                   </button>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold border-2 border-white dark:border-slate-800 shadow-sm cursor-pointer">PM</div>
              </div>
           </header>
           <main className="flex-1 overflow-auto p-8 relative">
             <div className="max-w-7xl mx-auto h-full">
                {renderContent()}
             </div>
           </main>
        </div>
      </div>
    </ProjectContext.Provider>
  );
};

export default App;