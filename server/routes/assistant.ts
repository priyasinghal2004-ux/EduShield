import axios from 'axios';
import { Router, type Response } from 'express';
import { env } from '../config/env.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { Intervention } from '../models/Intervention.ts';
import { Prediction } from '../models/Prediction.ts';
import { Student } from '../models/Student.ts';

const router = Router();

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

router.get('/status', authenticate, (_req: AuthenticatedRequest, res: Response) => {
  res.json({
    configured: Boolean(env.openRouterApiKey),
    model: env.openRouterModel,
  });
});

router.post('/chat', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { messages, studentId } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const sanitizedMessages: ChatMessageInput[] = messages
      .filter(
        (m): m is ChatMessageInput =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 4000),
      }));

    if (sanitizedMessages.length === 0) {
      res.status(400).json({ error: 'Valid non-empty chat messages are required.' });
      return;
    }

    let studentContextBlock = '';
    if (typeof studentId === 'string' && studentId.trim()) {
      const student = await Student.findOne({ studentId: studentId.trim().toUpperCase() }).lean();
      if (student) {
        const [latestPrediction, interventions] = await Promise.all([
          Prediction.findOne({ student: student._id }).sort({ predictedAt: -1 }).lean(),
          Intervention.find({ student: student._id }).sort({ createdAt: -1 }).limit(5).lean(),
        ]);

        const contributions: Array<{
          label: string;
          value: number;
          shapValue: number;
          direction: string;
        }> = latestPrediction?.shapExplanation?.contributions || [];

        const topDrivers =
          contributions
            .slice(0, 4)
            .map(
              (c) =>
                `${c.label}: value=${c.value}, SHAP=${c.shapValue >= 0 ? '+' : ''}${c.shapValue} (${c.direction})`
            )
            .join('; ') || 'No SHAP assessment recorded yet';

        const interventionLines =
          interventions.length > 0
            ? interventions
                .map((iv) => `- [${iv.status}] ${iv.interventionType}: ${iv.description}`)
                .join('\n')
            : '- None logged yet';

        studentContextBlock = `\n\nActive Student Context (from school database):
- Student ID: ${student.studentId} (Roll Number: ${student.rollNumber})
- Name: ${student.name}
- Class & Section: ${student.className} (Academic Year ${student.academicYear})
- Attendance Rate: ${student.attendanceRate}%
- Academic Performance Index (0-4.0 scale): ${student.gpa}
- Failed Subjects: ${student.failedCourses}
- Disciplinary Incidents: ${student.disciplinaryIncidents}
- Consecutive Absences: ${student.consecutiveAbsences}
- Current Risk Level: ${student.currentRiskLevel}
- Latest SHAP Drivers: ${topDrivers}
- Existing Interventions:\n${interventionLines}`;
      }
    }

    if (!env.openRouterApiKey) {
      res.status(503).json({
        error:
          'OpenRouter API key is not configured on the server. Set OPENROUTER_API_KEY in the server environment secrets to enable live AI responses.',
        configured: false,
      });
      return;
    }

    const systemPrompt = `You are a School Student Support & Academic Monitoring Assistant helping Indian school Principals, School Administrators, Class Teachers, and Subject Teachers.
Provide practical, empathetic, school-appropriate suggestions for:
1. Academic Counselling and Parent-Teacher Meetings
2. Remedial Classes, Unit Test / Periodic Assessment preparation, and Half-Yearly / Annual Examination readiness
3. Attendance recovery and addressing consecutive absence streaks
Keep responses concise, structured with clear steps, and grounded in student context when provided.${studentContextBlock}`;

    const openRouterRes = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: env.openRouterModel,
        messages: [{ role: 'system', content: systemPrompt }, ...sanitizedMessages],
        temperature: 0.4,
        max_tokens: 700,
      },
      {
        headers: {
          Authorization: `Bearer ${env.openRouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': env.appUrl || 'http://localhost:3000',
          'X-Title': 'EduShield — Student Retention & Early Intervention System',
        },
        timeout: 30000,
      }
    );

    const reply =
      openRouterRes.data?.choices?.[0]?.message?.content?.trim() ||
      'No response content returned by OpenRouter.';

    res.json({
      reply,
      model: openRouterRes.data?.model || env.openRouterModel,
      configured: true,
    });
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status || 502;
      const upstreamMsg =
        err.response?.data?.error?.message ||
        err.message ||
        'OpenRouter service temporarily unavailable.';
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: `OpenRouter API unavailable: ${upstreamMsg}`,
        configured: Boolean(env.openRouterApiKey),
      });
      return;
    }

    console.error('Assistant chat error:', err);
    res.status(500).json({ error: 'Unable to process AI assistant request.' });
  }
});

export default router;
