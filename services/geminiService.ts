import { GoogleGenAI, Type } from "@google/genai";
import { ClientNote, Task, TestScript, Project, Priority } from "../types";

// Helper to get client instance with dynamic key
const getAiClient = (apiKey: string) => {
  // Use the key passed from Settings, or fallback to environment variable if available
  const key = apiKey || process.env.API_KEY || '';
  if (!key) throw new Error("API Key is missing. Please configure it in Settings.");
  return new GoogleGenAI({ apiKey: key });
};

const MODEL_COMPLEX = 'gemini-3-pro-preview';
const MODEL_FAST = 'gemini-3-flash-preview';

export const generateBRDFromNotes = async (notes: ClientNote[], apiKey: string): Promise<string> => {
  if (notes.length === 0) return "<p>No notes provided.</p>";

  const notesText = notes.map(n => `- [Label: ${n.label || 'General'}] (${n.timestamp}): ${n.content} ${n.attachments ? `(Files: ${n.attachments.map(a=>a.name).join(', ')})` : ''}`).join('\n');
  
  const prompt = `
    Bertindaklah sebagai Senior Product Manager profesional.
    Tugas: Buat Business Requirement Document (BRD) berdasarkan catatan klien berikut.

    KETENTUAN FORMAT (SANGAT PENTING):
    1. **Format Output:** Gunakan **HTML murni** (tanpa tag \`\`\`html atau markdown). Gunakan tag <h2>, <h3>, <p>, <ul>, <li>, <strong>.
    2. **Gaya Penulisan:** Standar artikel **"Medium"**. Gunakan bahasa Indonesia yang mengalir, humanis, profesional, dan rapi.
    3. **LARANGAN:** JANGAN gunakan simbol Markdown seperti tanda bintang (*) untuk bold atau pagar (#) untuk heading. JANGAN gunakan bahasa robotik.
    
    STRUKTUR:
    <h2>Executive Summary</h2>
    <p>Ringkasan naratif tentang proyek ini.</p>

    <h2>Functional Requirements</h2>
    <p>Analisis kebutuhan berdasarkan label topik:</p>
    (Kelompokkan kebutuhan berdasarkan Label dari catatan. Buat narasi yang menjelaskan fitur tersebut).

    <h2>Non-Functional Requirements</h2>
    (Jelaskan keamanan, performa, dll).

    <h2>User Stories</h2>
    (Contoh alur pengguna dalam bentuk narasi point).

    Catatan Klien:
    ${notesText}
  `;

  try {
    const ai = getAiClient(apiKey);
    const response = await ai.models.generateContent({
      model: MODEL_COMPLEX,
      contents: prompt,
    });
    return response.text || "<p>Gagal membuat BRD.</p>";
  } catch (error) {
    console.error("Gemini BRD Error:", error);
    return `<p style="color:red">Error generating BRD: ${(error as any).message}</p>`;
  }
};

export const generateTasksFromBRD = async (brdContent: string, developers: string[], apiKey: string): Promise<Task[]> => {
  const devsList = developers.length > 0 ? developers.join(', ') : "Unassigned";
  
  const prompt = `
    Role: Technical Project Manager.
    Task: Break down the following BRD content into technical tasks.
    Context: Developers available: ${devsList}.
    LANGUAGE: INDONESIAN (Gunakan Bahasa Indonesia untuk Title dan Description).
    
    Output: JSON Array only.
    Schema: [{ "title": string, "description": string, "estimatedHours": number, "assignee": string, "priority": "High"|"Medium"|"Low" }]

    BRD Content (HTML):
    ${brdContent.substring(0, 20000)} 
  `;

  try {
    const ai = getAiClient(apiKey);
    const response = await ai.models.generateContent({
      model: MODEL_FAST,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
         responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                estimatedHours: { type: Type.NUMBER },
                assignee: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] }
              },
              required: ['title', 'description', 'estimatedHours', 'assignee', 'priority']
            }
         }
      }
    });

    const jsonText = response.text;
    if (!jsonText) return [];

    const rawTasks = JSON.parse(jsonText);
    
    return rawTasks.map((t: any) => ({
      id: crypto.randomUUID(),
      title: t.title,
      description: t.description,
      assignee: t.assignee,
      status: 'To Do',
      priority: t.priority || Priority.MEDIUM,
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + (t.estimatedHours || 8) * 3600 * 1000).toISOString().split('T')[0],
      estimatedHours: t.estimatedHours
    }));

  } catch (error) {
    console.error("Gemini Task Error:", error);
    return [];
  }
};

export const generateTestScriptsFromTasks = async (tasks: Task[], apiKey: string): Promise<TestScript[]> => {
  if (tasks.length === 0) return [];
  
  const tasksJson = JSON.stringify(tasks.map(t => ({ id: t.id, title: t.title, description: t.description })));

  const prompt = `
    Role: QA Lead.
    Task: Create a test script for each task.
    LANGUAGE: INDONESIAN (Gunakan Bahasa Indonesia untuk Title, Steps, dan Expected Result).
    Output: JSON Array.
    
    Tasks:
    ${tasksJson}
  `;

  try {
    const ai = getAiClient(apiKey);
    const response = await ai.models.generateContent({
      model: MODEL_FAST,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    taskId: { type: Type.STRING },
                    title: { type: Type.STRING },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    expectedResult: { type: Type.STRING }
                }
            }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) return [];
    const rawScripts = JSON.parse(jsonText);

    return rawScripts.map((s: any) => ({
        id: crypto.randomUUID(),
        taskId: s.taskId,
        title: s.title,
        steps: s.steps,
        expectedResult: s.expectedResult,
        status: 'Pending'
    }));

  } catch (error) {
    console.error("Gemini Test Script Error:", error);
    return [];
  }
};

export const generateProjectStatusReport = async (project: Project, apiKey: string): Promise<string> => {
    const summary = {
        name: project.name,
        totalTasks: project.tasks.length,
        completedTasks: project.tasks.filter(t => t.status === 'Done').length,
        openIssues: project.issues.filter(i => i.status === 'Open').length,
        criticalIssues: project.issues.filter(i => i.severity === 'Critical').length,
        notesCount: project.clientNotes.length
    };

    const prompt = `
        Role: Project Manager.
        Task: Write a concise Project Status Report (Executive Summary).
        Tone: Professional, Insightful.
        Language: Indonesian.
        Data: ${JSON.stringify(summary)}
    `;

    try {
        const ai = getAiClient(apiKey);
        const response = await ai.models.generateContent({
            model: MODEL_COMPLEX,
            contents: prompt
        });
        return response.text || "Unable to generate report.";
    } catch (e) {
        return "Error generating AI report. Check API Key.";
    }
}