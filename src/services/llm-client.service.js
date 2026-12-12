/**
 * Động Cơ Kết Nối AI LLM API Thực Thụ (Multi-Provider Function Calling + Multi-Turn Conversation)
 * Phụ trách (Tech Lead / AI & API): Nguyễn Đức Cường
 *
 * Hỗ trợ 3 chuẩn AI API phổ biến nhất với Tool/Function Calling tự động trên 8 công cụ nội bộ + Vector RAG:
 *   1. Google Gemini API (`GEMINI_API_KEY` — Mặc định `gemini-2.5-flash` / fallback `gemini-2.0-flash`)
 *   2. Groq Cloud / OpenAI Compatible API (`GROQ_API_KEY` -> `llama-3.3-70b-versatile` hoặc `OPENAI_API_KEY` -> `gpt-4o-mini`)
 *   3. Anthropic Claude API (`CLAUDE_API_KEY` -> `claude-3-5-haiku-latest`)
 */

const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const ChatbotTools = require('./chatbot-tools.service');

// Lưu lịch sử đoạn chat nhiều lượt theo từng session_id (tối đa 16 lượt gần nhất/session)
const sessionConversations = new Map();

function getActiveLlmProviderInfo() {
  const geminiKey = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '';
  const groqKey = process.env.GROQ_API_KEY || env.GROQ_API_KEY || '';
  const openaiKey = process.env.OPENAI_API_KEY || env.OPENAI_API_KEY || '';
  const claudeKey = process.env.CLAUDE_API_KEY || env.CLAUDE_API_KEY || '';

  if (geminiKey) {
    return {
      available: true,
      provider: 'GEMINI',
      model: process.env.GEMINI_MODEL || env.GEMINI_MODEL || 'gemini-2.5-flash',
      apiKey: geminiKey
    };
  }
  if (groqKey) {
    return {
      available: true,
      provider: 'GROQ',
      model: process.env.GROQ_MODEL || env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: groqKey
    };
  }
  if (openaiKey) {
    return {
      available: true,
      provider: 'OPENAI',
      model: process.env.OPENAI_MODEL || env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: process.env.OPENAI_BASE_URL || env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      apiKey: openaiKey
    };
  }
  if (claudeKey) {
    return {
      available: true,
      provider: 'CLAUDE',
      model: 'claude-3-5-haiku-latest',
      apiKey: claudeKey
    };
  }
  return {
    available: false,
    provider: 'NONE',
    model: 'local-rag-fallback',
    apiKey: ''
  };
}

/**
 * Lưu khóa AI API vào biến môi trường runtime và file `.env` cục bộ (đã chặn bởi `.gitignore`, không đẩy lên GitHub)
 */
function setRuntimeApiKey({ provider = 'GEMINI', apiKey = '', model = '' }) {
  const cleanKey = String(apiKey || '').trim();
  const envKeyMap = {
    GEMINI: 'GEMINI_API_KEY',
    GROQ: 'GROQ_API_KEY',
    OPENAI: 'OPENAI_API_KEY',
    CLAUDE: 'CLAUDE_API_KEY'
  };
  const targetEnvVar = envKeyMap[provider] || 'GEMINI_API_KEY';

  process.env[targetEnvVar] = cleanKey;
  env[targetEnvVar] = cleanKey;
  if (model && provider === 'GEMINI') {
    process.env.GEMINI_MODEL = model;
    env.GEMINI_MODEL = model;
  }

  // Cập nhật an toàn vào file .env cục bộ nếu tồn tại
  try {
    const envPath = path.join(__dirname, '../../.env');
    let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf-8') : '';
    const regex = new RegExp(`^${targetEnvVar}=.*$`, 'm');
    const newLine = `${targetEnvVar}="${cleanKey}"`;
    if (regex.test(content)) {
      content = content.replace(regex, newLine);
    } else {
      content = content.trimEnd() + `\n${newLine}\n`;
    }
    fs.writeFileSync(envPath, content, 'utf-8');
  } catch {
    // Bỏ qua nếu môi trường container read-only
  }

  return getActiveLlmProviderInfo();
}

function getSessionHistory(sessionId = 'default') {
  return sessionConversations.get(sessionId) || [];
}

function appendSessionTurn(sessionId, userText, assistantText, meta = {}) {
  const history = sessionConversations.get(sessionId) || [];
  const now = new Date().toISOString();
  history.push({ role: 'user', content: userText, timestamp: now });
  history.push({
    role: 'assistant',
    content: assistantText,
    timestamp: now,
    aiMode: meta.aiMode || 'LOCAL_RAG_FALLBACK',
    provider: meta.provider || null,
    toolCalled: meta.toolCalled || null
  });
  if (history.length > 20) {
    sessionConversations.set(sessionId, history.slice(-20));
  } else {
    sessionConversations.set(sessionId, history);
  }
}

function clearSessionHistory(sessionId) {
  sessionConversations.delete(sessionId);
}

function toGeminiSchema(paramSchema) {
  if (!paramSchema || typeof paramSchema !== 'object') return { type: 'OBJECT', properties: {} };
  const props = {};
  for (const [k, v] of Object.entries(paramSchema.properties || {})) {
    props[k] = {
      type: String(v.type || 'string').toUpperCase(),
      description: v.description || ''
    };
  }
  const out = { type: 'OBJECT', properties: props };
  if (Array.isArray(paramSchema.required) && paramSchema.required.length > 0) {
    out.required = paramSchema.required;
  }
  return out;
}

/**
 * 1. Google Gemini Native Function Calling Loop (tối đa 3 vòng gọi tool tự động)
 */
async function callGeminiWithFunctionCalling({
  apiKey,
  model,
  systemInstruction,
  history,
  userMessage,
  ragContextText,
  userContext,
  timeoutMs = 4500
}) {
  const candidateModels = [model, 'gemini-2.0-flash', 'gemini-1.5-flash'].filter(
    (v, idx, arr) => v && arr.indexOf(v) === idx
  );

  const functionDeclarations = ChatbotTools.TOOL_DECLARATIONS.map(t => ({
    name: t.name,
    description: t.description,
    parameters: toGeminiSchema(t.parameters)
  }));

  const contents = [];
  for (const turn of history.slice(-10)) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }]
    });
  }

  const enrichedUserText = ragContextText
    ? `[Ngữ cảnh Kho tri thức Vector RAG Mây Travel]\n${ragContextText}\n\n[Tin nhắn của khách hàng]\n${userMessage}`
    : userMessage;

  contents.push({ role: 'user', parts: [{ text: enrichedUserText }] });

  const executedTools = [];
  const collectedBestTrips = [];
  const collectedTours = [];

  for (const activeModel of candidateModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const workingContents = [...contents];

      for (let round = 0; round < 3; round++) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: workingContents,
            tools: [{ functionDeclarations }],
            generationConfig: { temperature: 0.25, maxOutputTokens: 700 }
          })
        });

        if (!res.ok) {
          if (res.status === 404) break; // Thử sang model dự phòng tiếp theo
          const errText = await res.text().catch(() => '');
          throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 180)}`);
        }

        const data = await res.json();
        const candidateContent = data?.candidates?.[0]?.content;
        const parts = candidateContent?.parts || [];
        const fnCalls = parts.filter(p => p.functionCall);

        if (fnCalls.length === 0) {
          const finalReply = parts.map(p => p.text || '').join('').trim();
          if (finalReply) {
            return {
              success: true,
              provider: 'GEMINI',
              model: activeModel,
              reply: finalReply,
              executedTools,
              bestTrips: collectedBestTrips,
              suggestedTours: collectedTours
            };
          }
          break;
        }

        workingContents.push(candidateContent);
        const responseParts = [];

        for (const part of fnCalls) {
          const fnName = part.functionCall.name;
          const fnArgs = part.functionCall.args || {};
          const toolOut = await ChatbotTools.executeTool(fnName, fnArgs, { user: userContext });
          executedTools.push({ name: fnName, args: fnArgs, output: toolOut });

          if (fnName === 'find_best_vehicle_trips' && Array.isArray(toolOut?.bestTrips)) {
            collectedBestTrips.push(...toolOut.bestTrips);
          }
          if (fnName === 'search_tours' && Array.isArray(toolOut?.raw_tours)) {
            collectedTours.push(...toolOut.raw_tours);
          }

          responseParts.push({
            functionResponse: {
              name: fnName,
              response: { result: toolOut }
            }
          });
        }

        workingContents.push({ role: 'user', parts: responseParts });
      }
    } catch (err) {
      if (activeModel === candidateModels[candidateModels.length - 1]) {
        return { success: false, error: err.message };
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { success: false, error: 'GEMINI_NO_VALID_RESPONSE' };
}

/**
 * 2. OpenAI / Groq Compatible Function Calling Loop (`tool_calls`)
 */
async function callOpenAiCompatibleWithTools({
  apiKey,
  baseUrl,
  providerLabel,
  model,
  systemInstruction,
  history,
  userMessage,
  ragContextText,
  userContext,
  timeoutMs = 4500
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const executedTools = [];
  const collectedBestTrips = [];
  const collectedTours = [];

  try {
    const messages = [
      {
        role: 'system',
        content: ragContextText
          ? `${systemInstruction}\n\n[KHO TRI THỨC VECTOR RAG HIỆN TẠI]\n${ragContextText}`
          : systemInstruction
      }
    ];
    for (const turn of history.slice(-10)) {
      messages.push({ role: turn.role, content: turn.content });
    }
    messages.push({ role: 'user', content: userMessage });

    const tools = ChatbotTools.TOOL_DECLARATIONS.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters || { type: 'object', properties: {} }
      }
    }));

    for (let round = 0; round < 3; round++) {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages,
          tools,
          tool_choice: 'auto',
          temperature: 0.25,
          max_tokens: 700
        })
      });

      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        throw new Error(`${providerLabel} HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
      }

      const json = await res.json();
      const assistantMsg = json?.choices?.[0]?.message;
      if (!assistantMsg) break;

      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
        const text = (assistantMsg.content || '').trim();
        if (text) {
          return {
            success: true,
            provider: providerLabel,
            model,
            reply: text,
            executedTools,
            bestTrips: collectedBestTrips,
            suggestedTours: collectedTours
          };
        }
        break;
      }

      messages.push(assistantMsg);
      for (const tc of assistantMsg.tool_calls) {
        const fnName = tc.function?.name;
        let fnArgs = {};
        try {
          fnArgs = JSON.parse(tc.function?.arguments || '{}');
        } catch {}

        const toolOut = await ChatbotTools.executeTool(fnName, fnArgs, { user: userContext });
        executedTools.push({ name: fnName, args: fnArgs, output: toolOut });

        if (fnName === 'find_best_vehicle_trips' && Array.isArray(toolOut?.bestTrips)) {
          collectedBestTrips.push(...toolOut.bestTrips);
        }
        if (fnName === 'search_tours' && Array.isArray(toolOut?.raw_tours)) {
          collectedTours.push(...toolOut.raw_tours);
        }

        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolOut)
        });
      }
    }
    return { success: false, error: `${providerLabel}_EMPTY_REPLY` };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 3. Anthropic Claude Function Calling Loop (`tool_use` -> `tool_result`)
 */
async function callClaudeWithTools({
  apiKey,
  model,
  systemInstruction,
  history,
  userMessage,
  ragContextText,
  userContext,
  timeoutMs = 4500
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const executedTools = [];
  const collectedBestTrips = [];
  const collectedTours = [];

  try {
    const messages = [];
    for (const turn of history.slice(-10)) {
      messages.push({ role: turn.role, content: turn.content });
    }
    messages.push({
      role: 'user',
      content: ragContextText
        ? `[KHO TRI THỨC VECTOR RAG]\n${ragContextText}\n\n[KHÁCH HỎI]\n${userMessage}`
        : userMessage
    });

    const tools = ChatbotTools.TOOL_DECLARATIONS.map(t => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters || { type: 'object', properties: {} }
    }));

    for (let round = 0; round < 3; round++) {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          max_tokens: 700,
          temperature: 0.25,
          system: systemInstruction,
          tools,
          messages
        })
      });

      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        throw new Error(`Claude HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
      }

      const json = await res.json();
      const blocks = json?.content || [];
      const toolUses = blocks.filter(b => b.type === 'tool_use');

      if (toolUses.length === 0) {
        const text = blocks.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
        if (text) {
          return {
            success: true,
            provider: 'CLAUDE',
            model,
            reply: text,
            executedTools,
            bestTrips: collectedBestTrips,
            suggestedTours: collectedTours
          };
        }
        break;
      }

      messages.push({ role: 'assistant', content: blocks });
      const toolResults = [];
      for (const tu of toolUses) {
        const toolOut = await ChatbotTools.executeTool(tu.name, tu.input || {}, { user: userContext });
        executedTools.push({ name: tu.name, args: tu.input || {}, output: toolOut });

        if (tu.name === 'find_best_vehicle_trips' && Array.isArray(toolOut?.bestTrips)) {
          collectedBestTrips.push(...toolOut.bestTrips);
        }
        if (tu.name === 'search_tours' && Array.isArray(toolOut?.raw_tours)) {
          collectedTours.push(...toolOut.raw_tours);
        }

        toolResults.push({
          type: 'tool_result',
          tool_use_id: tu.id,
          content: JSON.stringify(toolOut)
        });
      }
      messages.push({ role: 'user', content: toolResults });
    }
    return { success: false, error: 'CLAUDE_EMPTY_REPLY' };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Hàm điều phối chính: Gọi AI LLM API thật với Function Calling 8 Tools + Lịch sử hội thoại + Vector RAG
 */
async function runAgenticLlmTurn({
  sessionId = 'default',
  userMessage,
  systemInstruction,
  ragChunks = [],
  userContext = null,
  timeoutMs = 4500
}) {
  const providerInfo = getActiveLlmProviderInfo();
  if (!providerInfo.available || typeof fetch !== 'function') {
    return { success: false, reason: 'NO_API_KEY_CONFIGURED', providerInfo };
  }

  const history = getSessionHistory(sessionId);
  const ragContextText = ragChunks
    .map(c => `- [${c.docType}] ${c.title}: ${c.content}`)
    .join('\n');

  if (providerInfo.provider === 'GEMINI') {
    return await callGeminiWithFunctionCalling({
      apiKey: providerInfo.apiKey,
      model: providerInfo.model,
      systemInstruction,
      history,
      userMessage,
      ragContextText,
      userContext,
      timeoutMs
    });
  }

  if (providerInfo.provider === 'GROQ' || providerInfo.provider === 'OPENAI') {
    return await callOpenAiCompatibleWithTools({
      apiKey: providerInfo.apiKey,
      baseUrl: providerInfo.baseUrl,
      providerLabel: providerInfo.provider,
      model: providerInfo.model,
      systemInstruction,
      history,
      userMessage,
      ragContextText,
      userContext,
      timeoutMs
    });
  }

  if (providerInfo.provider === 'CLAUDE') {
    return await callClaudeWithTools({
      apiKey: providerInfo.apiKey,
      model: providerInfo.model,
      systemInstruction,
      history,
      userMessage,
      ragContextText,
      userContext,
      timeoutMs
    });
  }

  return { success: false, reason: 'UNSUPPORTED_PROVIDER' };
}

module.exports = {
  getActiveLlmProviderInfo,
  setRuntimeApiKey,
  getSessionHistory,
  appendSessionTurn,
  clearSessionHistory,
  runAgenticLlmTurn
};
