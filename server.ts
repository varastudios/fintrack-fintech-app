import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '12mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/ai/insight', async (req, res) => {
  try {
    const {
      totalSpent = 0,
      monthlyCap = 4500,
      income = 0,
      topCategory = 'Dining',
      topCategoryAmount = 0,
      vaultTitle = 'Tokyo Summer Trip',
      vaultRemaining = 1125,
    } = req.body ?? {};

    const ai = getGeminiClient();
    const prompt = `Analyze this personal finance snapshot and provide one crisp, encouraging 2-sentence insight (max 42 words total):
- Monthly Income: $${Number(income).toFixed(2)}
- Monthly Spent: $${Number(totalSpent).toFixed(2)} out of $${Number(monthlyCap).toFixed(2)} budget cap
- Top Expense Category: ${String(topCategory)} ($${Number(topCategoryAmount).toFixed(2)})
- Active Savings Vault: ${String(vaultTitle)} ($${Number(vaultRemaining).toFixed(2)} remaining to target)

Return JSON with fields: headline (short 3-5 word summary), message (concise 2-sentence advice referencing specific dollar numbers and the vault), highlightAmount (string like "$240.00"), and vaultName (string).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a concise, precise personal wealth analyst for FinTrack. Keep copy direct, numerical, and actionable.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            message: { type: Type.STRING },
            highlightAmount: { type: Type.STRING },
            vaultName: { type: Type.STRING },
          },
          required: ['headline', 'message', 'highlightAmount', 'vaultName'],
        },
      },
    });

    const text = (response.text ?? '{}').trim();
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error) {
    console.error('AI insight error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate financial insight.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/scan-receipt', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Receipt image data is required.' });
      return;
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const validMime = typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: validMime,
              data: cleanBase64,
            },
          },
          {
            text: 'Extract all receipt details accurately. Return JSON with merchant, dateIso (ISO string or YYYY-MM-DD), category (one of: Dining, Shopping, Groceries, Transit, Fun, Bills, Salary, Invest, Health & Well, Technology, Housing), items (array of {quantity, name, price}), subtotal, tax, tip, total, confidence (0-100), and suggestedTags (up to 3 short lowercase tags without #).',
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING },
            dateIso: { type: Type.STRING },
            category: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  quantity: { type: Type.NUMBER },
                  name: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                },
                required: ['quantity', 'name', 'price'],
              },
            },
            subtotal: { type: Type.NUMBER },
            tax: { type: Type.NUMBER },
            tip: { type: Type.NUMBER },
            total: { type: Type.NUMBER },
            confidence: { type: Type.NUMBER },
            suggestedTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['merchant', 'category', 'items', 'subtotal', 'tax', 'tip', 'total', 'confidence'],
        },
      },
    });

    const text = (response.text ?? '{}').trim();
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error) {
    console.error('Receipt OCR error:', error);
    const message = error instanceof Error ? error.message : 'Failed to scan receipt.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
