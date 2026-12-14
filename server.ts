import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import express from 'express';
import dotenv from 'dotenv';dotenv.config({ path: '.env.local' });
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  PLANT_CATEGORIES,
  type CareSource,
  type DynamicCareLookupResult,
  type GeminiChatRoleMode,
  type PlantCategory,
  type PlantSuggestion,
} from './src/types.ts';
import { toLocalDateString } from './src/utils/dates.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

interface INatTaxon {
  id: number;
  name: string;
  rank?: string;
  preferred_common_name?: string;
  english_common_name?: string;
  wikipedia_url?: string;
  default_photo?: {
    medium_url?: string;
    square_url?: string;
    url?: string;
  };
}

interface WikiSummary {
  title?: string;
  extract?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PHYTORA-Smart-Plant-Care/1.0',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchINatPlants(queryText: string, perPage = 8): Promise<INatTaxon[]> {
  const clean = queryText.trim();
  if (!clean) return [];
  const url = `https://api.inaturalist.org/v1/taxa/autocomplete?q=${encodeURIComponent(
    clean
  )}&taxon_id=47126&per_page=${perPage}`;
  const data = await fetchJsonWithTimeout<{ results?: INatTaxon[] }>(url);
  return Array.isArray(data?.results) ? data.results : [];
}

async function fetchWikipediaSummary(titleOrUrl: string): Promise<WikiSummary | null> {
  let slug = titleOrUrl.trim();
  if (!slug) return null;
  if (slug.startsWith('http')) {
    const parts = slug.split('/wiki/');
    if (parts.length < 2) return null;
    slug = decodeURIComponent(parts[1]);
  }
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    slug.replace(/\s+/g, '_')
  )}`;
  return fetchJsonWithTimeout<WikiSummary>(url, 4500);
}

function normalizeCategory(raw: unknown): PlantCategory {
  if (typeof raw === 'string') {
    const match = PLANT_CATEGORIES.find(
      (c) => c.toLowerCase() === raw.trim().toLowerCase()
    );
    if (match) return match;
    const lower = raw.toLowerCase();
    if (lower.includes('succulent') || lower.includes('cactus')) return 'Succulents';
    if (lower.includes('herb')) return 'Herbs';
    if (lower.includes('vegetable') || lower.includes('fruit')) return 'Vegetables';
    if (lower.includes('tree')) return 'Trees';
    if (lower.includes('flower') || lower.includes('bloom')) return 'Flowering plants';
    if (lower.includes('outdoor') || lower.includes('shrub')) return 'Outdoor plants';
  }
  return 'Indoor plants';
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function toStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  return val
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .slice(0, 6);
}

function isRelevantTaxonMatch(queryText: string, taxon: INatTaxon): boolean {
  const tokens = queryText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return true;
  const hay = `${taxon.preferred_common_name || ''} ${taxon.english_common_name || ''} ${taxon.name || ''}`.toLowerCase();
  return tokens.some((tok) => hay.includes(tok));
}

const app = express();

async function startServer() {
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'PHYTORA',
      geminiConfigured: Boolean(getAiClient()),
    });
  });

  // Dynamic live plant name suggestions (Kingdom Plantae via iNaturalist)
  app.get('/api/plants/suggest', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      res.json({ suggestions: [] });
      return;
    }

    const taxa = await searchINatPlants(q, 8);
    const suggestions: PlantSuggestion[] = taxa
      .filter((t) => Boolean(t.name))
      .map((t) => ({
        id: `inat-${t.id}`,
        commonName:
          t.preferred_common_name ||
          t.english_common_name ||
          t.name,
        scientificName: t.name,
        photoUrl:
          t.default_photo?.medium_url ||
          t.default_photo?.square_url ||
          t.default_photo?.url ||
          '',
        source: 'inaturalist' as const,
        rank: t.rank,
        wikipediaUrl: t.wikipedia_url,
      }));

    res.json({ suggestions });
  });

  // Dynamic botanical identification & care guide lookup for ANY plant
  app.post('/api/plants/care-lookup', async (req, res) => {
    const body = (req.body || {}) as { query?: string; scientificName?: string };
    const queryText = (body.query || '').trim();
    const hintSci = (body.scientificName || '').trim();

    if (!queryText && !hintSci) {
      res.status(400).json({ error: 'Please enter a plant name or scientific name.' });
      return;
    }

    const searchTarget = hintSci || queryText;

    // 1. Verify against iNaturalist Plantae taxonomy + get authentic photo
    const taxaResults = await searchINatPlants(searchTarget, 5);
    let primaryTaxon =
      taxaResults.find((t) => isRelevantTaxonMatch(searchTarget, t)) ||
      (queryText && hintSci ? (await searchINatPlants(queryText, 3))[0] : undefined);

    if (primaryTaxon && !isRelevantTaxonMatch(queryText || hintSci, primaryTaxon)) {
      primaryTaxon = undefined;
    }

    let wikiSummary: WikiSummary | null = null;
    if (primaryTaxon?.wikipedia_url) {
      wikiSummary = await fetchWikipediaSummary(primaryTaxon.wikipedia_url);
    } else if (primaryTaxon?.name) {
      wikiSummary = await fetchWikipediaSummary(primaryTaxon.name);
    } else {
      wikiSummary = await fetchWikipediaSummary(searchTarget);
    }

    const verifiedPhoto =
      primaryTaxon?.default_photo?.medium_url ||
      primaryTaxon?.default_photo?.square_url ||
      wikiSummary?.thumbnail?.source ||
      wikiSummary?.originalimage?.source ||
      '';

    const sources: CareSource[] = [];
    if (primaryTaxon) {
      sources.push({
        title: `iNaturalist: ${primaryTaxon.preferred_common_name || primaryTaxon.name}`,
        uri: `https://www.inaturalist.org/taxa/${primaryTaxon.id}`,
      });
    }
    if (wikiSummary?.content_urls?.desktop?.page) {
      sources.push({
        title: `Wikipedia: ${wikiSummary.title || searchTarget}`,
        uri: wikiSummary.content_urls.desktop.page,
      });
    }

    const ai = getAiClient();

    // 2. If Gemini API is configured, run Google Search Grounded botanical lookup
    if (ai) {
      try {
        const taxonHint = primaryTaxon
          ? `Botanical taxonomy candidate from iNaturalist: Common name "${
              primaryTaxon.preferred_common_name || queryText
            }", Scientific name "${primaryTaxon.name}".`
          : '';

        const prompt = `You are a horticultural botanist for PHYTORA.
Identify the plant requested by the user and provide accurate horticultural care guidance grounded in reliable botanical sources.
User input: "${queryText || hintSci}"
${hintSci ? `Scientific name hint: "${hintSci}"` : ''}
${taxonHint}

Rules:
1. If the user input does NOT refer to a real plant species, cultivar, herb, tree, succulent, flower, or vegetable (for example gibberish, a random object, or an invented name), set "identified": false and leave care fields empty. Never guess or fabricate a botanical match.
2. Otherwise set "identified": true and provide accurate, practical home-gardening guidance.
3. Return ONLY a single valid JSON object matching this exact structure (no extra prose outside JSON):
{
  "identified": boolean,
  "commonName": string,
  "scientificName": string,
  "category": "Indoor plants" | "Outdoor plants" | "Flowering plants" | "Succulents" | "Herbs" | "Vegetables" | "Trees",
  "description": string,
  "wateringSummary": string,
  "recommendedWateringDays": number,
  "sunlight": string,
  "soil": string,
  "fertilizer": string,
  "recommendedFertilizerDays": number,
  "temperaturePreference": string,
  "humidityPreference": string,
  "careInstructions": string,
  "commonProblems": string[],
  "beginnerTips": string[]
}`;

        const attempts: Array<{
          model: string;
          useSearch: boolean;
          thinking: ThinkingLevel;
        }> = [
          { model: 'gemini-4-hydrogen', useSearch: true, thinking: ThinkingLevel.LOW },
          { model: 'gemini-3.1-flash-lite', useSearch: true, thinking: ThinkingLevel.MEDIUM },
          { model: 'gemini-3.1-flash-lite', useSearch: false, thinking: ThinkingLevel.MEDIUM },
        ];

        let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
        let parsed: Record<string, unknown> | null = null;

        for (const attempt of attempts) {
          try {
            const candidate = await ai.models.generateContent({
              model: attempt.model,
              contents: prompt,
              config: {
                ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
                thinkingConfig: { thinkingLevel: attempt.thinking },
              },
            });
            const maybeParsed = candidate.text ? extractJsonObject(candidate.text) : null;
            if (maybeParsed) {
              response = candidate;
              parsed = maybeParsed;
              break;
            }
          } catch (attemptErr) {
            console.warn(
              `Care lookup attempt (${attempt.model}, search=${attempt.useSearch}) failed:`,
              attemptErr instanceof Error ? attemptErr.message : String(attemptErr)
            );
          }
        }

        // Collect grounding URLs
        const groundingChunks =
          response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        for (const chunk of groundingChunks) {
          if (chunk.web?.uri && /^https?:\/\//i.test(chunk.web.uri)) {
            if (!sources.some((s) => s.uri === chunk.web?.uri)) {
              sources.push({
                title: chunk.web.title || chunk.web.uri,
                uri: chunk.web.uri,
              });
            }
          }
        }

        if (parsed && parsed.identified === true) {
          const resolvedCommon =
            String(parsed.commonName || '').trim() ||
            primaryTaxon?.preferred_common_name ||
            queryText;
          const resolvedScientific =
            String(parsed.scientificName || '').trim() ||
            primaryTaxon?.name ||
            hintSci;

          // Fetch photo using resolved scientific name if we don't have one yet
          let finalPhoto = verifiedPhoto;
          if (!finalPhoto && resolvedScientific) {
            const retryTaxa = await searchINatPlants(resolvedScientific, 2);
            const firstWithPhoto = retryTaxa.find((t) => t.default_photo?.medium_url);
            if (firstWithPhoto?.default_photo?.medium_url) {
              finalPhoto = firstWithPhoto.default_photo.medium_url;
              if (!sources.some((s) => s.uri.includes('inaturalist.org'))) {
                sources.unshift({
                  title: `iNaturalist: ${firstWithPhoto.name}`,
                  uri: `https://www.inaturalist.org/taxa/${firstWithPhoto.id}`,
                });
              }
            } else {
              const retryWiki = await fetchWikipediaSummary(resolvedScientific);
              if (retryWiki?.thumbnail?.source) {
                finalPhoto = retryWiki.thumbnail.source;
              }
            }
          }

          const result: DynamicCareLookupResult = {
            identified: true,
            careStatus: 'verified',
            commonName: resolvedCommon,
            scientificName: resolvedScientific,
            category: normalizeCategory(parsed.category),
            photoUrl: finalPhoto,
            description:
              String(parsed.description || '').trim() ||
              wikiSummary?.extract ||
              '',
            wateringSummary: String(parsed.wateringSummary || '').trim(),
            recommendedWateringDays: Math.max(
              1,
              Math.min(90, Math.round(Number(parsed.recommendedWateringDays) || 7))
            ),
            sunlight: String(parsed.sunlight || 'Bright indirect light').trim(),
            soil: String(parsed.soil || 'Well-draining potting mix').trim(),
            fertilizer: String(
              parsed.fertilizer || 'Balanced fertilizer during active growth'
            ).trim(),
            recommendedFertilizerDays: Math.max(
              7,
              Math.min(180, Math.round(Number(parsed.recommendedFertilizerDays) || 30))
            ),
            temperaturePreference: String(parsed.temperaturePreference || '').trim(),
            humidityPreference: String(parsed.humidityPreference || '').trim(),
            careInstructions: String(parsed.careInstructions || '').trim(),
            commonProblems: toStringArray(parsed.commonProblems),
            beginnerTips: toStringArray(parsed.beginnerTips),
            sources: sources.slice(0, 6),
          };
          res.json(result);
          return;
        }

        if (parsed && parsed.identified === false && !primaryTaxon) {
          const notFound: DynamicCareLookupResult = {
            identified: false,
            careStatus: 'manual',
            message: `No botanical plant species matched "${queryText}". Check the spelling or fill in care details manually below.`,
            commonName: queryText,
            scientificName: hintSci,
            category: 'Indoor plants',
            photoUrl: '',
            description: '',
            wateringSummary: '',
            recommendedWateringDays: 7,
            sunlight: 'Bright indirect light',
            soil: 'Well-draining potting mix',
            fertilizer: '',
            recommendedFertilizerDays: 30,
            temperaturePreference: '',
            humidityPreference: '',
            careInstructions: '',
            commonProblems: [],
            beginnerTips: [],
            sources: [],
          };
          res.json(notFound);
          return;
        }
      } catch (err) {
        console.error('Dynamic care lookup Gemini error:', err);
        // Fall through to taxonomy fallback below without hiding partial info
      }
    }

    // 3. Fallback when Gemini API key is missing or temporarily unavailable:
    // Return honest taxonomic identification + photo from iNaturalist/Wikipedia if found,
    // clearly marking careStatus: 'partial' instead of inventing ungrounded care facts.
    if (primaryTaxon) {
      const partialResult: DynamicCareLookupResult = {
        identified: true,
        careStatus: 'partial',
        message: ai
          ? 'Plant species identified from botanical taxonomy, but detailed care guidance could not be fetched automatically right now. You can edit and save the care fields manually.'
          : 'Plant species and photograph verified via botanical taxonomy. Add GEMINI_API_KEY in Settings > Secrets to enable automatic AI care synthesis, or enter care details manually below.',
        commonName:
          primaryTaxon.preferred_common_name ||
          primaryTaxon.english_common_name ||
          queryText,
        scientificName: primaryTaxon.name,
        category: 'Indoor plants',
        photoUrl: verifiedPhoto,
        description: wikiSummary?.extract || '',
        wateringSummary: '',
        recommendedWateringDays: 7,
        sunlight: 'Bright indirect light',
        soil: 'Well-draining potting mix',
        fertilizer: '',
        recommendedFertilizerDays: 30,
        temperaturePreference: '',
        humidityPreference: '',
        careInstructions: wikiSummary?.extract || '',
        commonProblems: [],
        beginnerTips: [],
        sources: sources.slice(0, 4),
      };
      res.json(partialResult);
      return;
    }

    const unavailableResult: DynamicCareLookupResult = {
      identified: false,
      careStatus: 'manual',
      message: `No matching botanical record was found for "${queryText}". You can still save this plant and enter care instructions manually.`,
      commonName: queryText,
      scientificName: hintSci,
      category: 'Indoor plants',
      photoUrl: '',
      description: '',
      wateringSummary: '',
      recommendedWateringDays: 7,
      sunlight: 'Bright indirect light',
      soil: 'Well-draining potting mix',
      fertilizer: '',
      recommendedFertilizerDays: 30,
      temperaturePreference: '',
      humidityPreference: '',
      careInstructions: '',
      commonProblems: [],
      beginnerTips: [],
      sources: [],
    };
    res.json(unavailableResult);
  });

  // Server-Side Multi-Turn Gemini Botanist Chat (grounded in authenticated user's live Firestore state)
  app.post('/api/chat', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { message, history, mode, gardenContext } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        mode?: GeminiChatRoleMode;
        gardenContext?: {
          gardenerName?: string;
          plants?: Array<{
            name: string;
            scientificName?: string;
            category: string;
            wateringFrequencyDays: number;
            lastWateredDate: string;
            nextWateringDate: string;
            sunlight: string;
            soilType: string;
            notes?: string;
          }>;
          pendingTasks?: Array<{
            plantName: string;
            type: string;
            dueDate: string;
            notes?: string;
          }>;
          careLogsCount?: number;
          growthEntriesCount?: number;
        };
      };

      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const today = toLocalDateString();
      const ctxPlants = Array.isArray(gardenContext?.plants) ? gardenContext.plants : [];
      const ctxTasks = Array.isArray(gardenContext?.pendingTasks)
        ? gardenContext.pendingTasks
        : [];
      const gardenerName = (gardenContext?.gardenerName || '').trim() || 'PHYTORA Gardener';

      const plantsSummary =
        ctxPlants.length === 0
          ? 'The user currently has 0 saved plants.'
          : ctxPlants
              .slice(0, 60)
              .map(
                (p) =>
                  `- ${p.name} (${p.scientificName || p.category}): watered every ${p.wateringFrequencyDays}d, last watered ${p.lastWateredDate}, next watering ${p.nextWateringDate}, sunlight: ${p.sunlight}, soil: ${p.soilType}, notes: ${p.notes || 'none'}`
              )
              .join('\n');

      const pendingTasksSummary =
        ctxTasks.length === 0
          ? 'No pending non-watering care tasks.'
          : ctxTasks
              .slice(0, 40)
              .map(
                (t) =>
                  `- ${t.type} for ${t.plantName} due ${t.dueDate}${t.notes ? ` (${t.notes})` : ''}`
              )
              .join('\n');

      const roleMode: GeminiChatRoleMode = mode || 'general';
      let model = 'gemini-4-hydrogen';
      let thinkingLevel = ThinkingLevel.MEDIUM;
      let roleInstruction =
        'You are PHYTORA Botanist, a friendly, practical home gardening assistant helping with indoor and outdoor plant care.';

      if (roleMode === 'fast') {
        model = 'gemini-3.1-flash-lite';
        thinkingLevel = ThinkingLevel.MINIMAL;
        roleInstruction =
          'You are PHYTORA Quick Helper. Give concise, actionable, 2-4 sentence plant care answers immediately.';
      } else if (roleMode === 'deep_diagnosis') {
        model = 'gemini-4-hydrogen';
        thinkingLevel = ThinkingLevel.XHIGH;
        roleInstruction =
          'You are PHYTORA Plant Diagnostician. Perform thorough root-cause botanical analysis of symptoms (leaf yellowing, wilting, root rot, pests, light stress, soil pH/drainage) and provide structured recovery steps.';
      } else if (roleMode === 'care_planner') {
        model = 'gemini-4-hydrogen';
        thinkingLevel = ThinkingLevel.HIGH;
        roleInstruction =
          'You are PHYTORA Schedule & Seasonal Care Planner. Design clear, customized watering, fertilizing, pruning, and repotting routines tailored to the user’s actual saved plants.';
      }

      const systemInstruction = `${roleInstruction}
Today's date is ${today}. Gardener name: ${gardenerName}.
Always base any references to the user's collection strictly on their REAL saved records below (never invent plants, measurements, or logs that are not listed):
Saved Plants (${ctxPlants.length}):
${plantsSummary}

Pending Care Tasks:
${pendingTasksSummary}

Logged Care Activities Count: ${Number(gardenContext?.careLogsCount) || 0}
Logged Growth Observations Count: ${Number(gardenContext?.growthEntriesCount) || 0}

Remind the user gently when appropriate that watering recommendations vary with pot drainage, soil mix, humidity, and climate.`;

      const chatHistory = (Array.isArray(history) ? history : []).map((h) => ({
        role: h.role,
        parts: [{ text: h.text }],
      }));

      let activeModel = model;
      let responseText: string | undefined;

      try {
        const chat = ai.chats.create({
          model: activeModel,
          history: chatHistory,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        });
        const response = await chat.sendMessage({ message: message.trim() });
        responseText = response.text;
      } catch (primaryErr) {
        if (activeModel !== 'gemini-3.1-flash-lite') {
          console.warn(
            `Primary chat model ${activeModel} failed, falling back to gemini-3.1-flash-lite:`,
            primaryErr instanceof Error ? primaryErr.message : String(primaryErr)
          );
          activeModel = 'gemini-3.1-flash-lite';
          const fallbackChat = ai.chats.create({
            model: activeModel,
            history: chatHistory,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            },
          });
          const fallbackResponse = await fallbackChat.sendMessage({ message: message.trim() });
          responseText = fallbackResponse.text;
        } else {
          throw primaryErr;
        }
      }

      if (!responseText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      res.json({
        reply: responseText,
        modelUsed: activeModel,
        mode: roleMode,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini chat request failed.';
      console.error('Gemini /api/chat error:', err);
      res.status(500).json({ error: msg });
    }
  });

  // Vite middleware in development, static files in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const publicPath = path.join(__dirname, 'public');
    app.use(express.static(publicPath));
    app.get('*', (_req, res) => {
    res.sendFile(path.join(publicPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PHYTORA server running at http://localhost:${PORT}`);
  });
}

startServer();
