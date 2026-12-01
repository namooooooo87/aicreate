import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface JudgeRequestBody {
  caseTitle?: string;
  category?: string;
  situation?: string;
  selectedOptionLabel?: string;
  reasoning?: string;
  studentGrade?: string;
  nickname?: string;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets 패널을 확인해 주세요.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/judge', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as JudgeRequestBody;
      const caseTitle = String(body.caseTitle || '').trim().slice(0, 120);
      const category = String(body.category || '').trim().slice(0, 60);
      const situation = String(body.situation || '').trim().slice(0, 1200);
      const selectedOptionLabel = String(body.selectedOptionLabel || '').trim().slice(0, 240);
      const reasoning = String(body.reasoning || '').trim().slice(0, 800);
      const studentGrade = String(body.studentGrade || '중학교').trim().slice(0, 20);
      const nickname = String(body.nickname || '참가자').trim().slice(0, 30);

      if (!caseTitle || !situation || !selectedOptionLabel || !reasoning) {
        res.status(400).json({ error: '사건 정보, 선택한 행동, 그리고 변론 이유를 모두 입력해 주세요.' });
        return;
      }

      const ai = getGenAIClient();

      const prompt = [
        `학생 정보: ${nickname} (${studentGrade})`,
        `사건 분야: ${category}`,
        `사건명: ${caseTitle}`,
        `사건 상황: ${situation}`,
        `학생이 선택한 대응: ${selectedOptionLabel}`,
        `학생의 변론 이유: ${reasoning}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            '당신은 중학교 1~3학년 청소년을 위한 "AI 윤리 재판소"의 따뜻하면서도 논리적인 디지털 윤리 재판관입니다. ' +
            '학생이 제시된 디지털 윤리 딜레마 상황에서 선택한 행동과 직접 쓴 변론 이유를 읽고, ' +
            '1) 학생의 생각에서 잘 짚어낸 윤리적 포인트(공감, 책임감, 사실 확인, 인권 존중 등)를 먼저 인정해 주고, ' +
            '2) 중학생 눈높이에 맞게 한 걸음 더 생각해 볼 관점이나 현실적인 대처 팁을 친근한 존댓말로 조언해 주세요. ' +
            '비난하거나 훈계하지 말고, 스스로 윤리적 판단력을 키우도록 격려하세요. ' +
            'score는 변론의 진정성, 논리성, 디지털 시민성 고려 수준에 따라 65~100 사이의 정수로 부여하세요.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdictTitle: {
                type: Type.STRING,
                description: '학생의 판결과 변론 성향을 요약한 짧은 한 줄 판결문 제목 (최대 45자)',
              },
              feedback: {
                type: Type.STRING,
                description: '학생의 선택과 변론을 구체적으로 언급하며 칭찬과 보완점을 전하는 2~4문장의 판결 피드백',
              },
              takeaway: {
                type: Type.STRING,
                description: '이 사건에서 꼭 기억해야 할 핵심 디지털 윤리·리터러시 원칙 1문장',
              },
              score: {
                type: Type.INTEGER,
                description: '윤리적 성찰 점수 (65 이상 100 이하의 정수)',
              },
            },
            required: ['verdictTitle', 'feedback', 'takeaway', 'score'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI 재판관의 응답이 비어 있습니다. 다시 시도해 주세요.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        verdictTitle?: string;
        feedback?: string;
        takeaway?: string;
        score?: number;
      };

      const boundedScore = Math.max(65, Math.min(100, Math.round(Number(parsed.score) || 85)));

      res.json({
        verdictTitle: String(parsed.verdictTitle || 'AI 재판관의 윤리 판결').slice(0, 95),
        feedback: String(parsed.feedback || '').slice(0, 1450),
        takeaway: String(parsed.takeaway || '').slice(0, 380),
        score: boundedScore,
      });
    } catch (error) {
      console.error('AI Judge API error:', error);
      const message = error instanceof Error ? error.message : 'AI 재판관 연결 중 오류가 발생했습니다.';
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({ error: '요청이 잠시 몰렸습니다. 몇 초 뒤 다시 판결을 요청해 주세요.' });
        return;
      }
      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(403).json({ error: 'API 키 인증을 확인할 수 없습니다. Settings > Secrets 패널을 확인해 주세요.' });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
