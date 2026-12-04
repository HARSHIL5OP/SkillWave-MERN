const WANDBOX_ENDPOINT = 'https://wandbox.org/api/compile.json';
const JUDGE0_ENDPOINT = 'https://ce.judge0.com/submissions?base64_encoded=false&wait=true';

const WANDBOX_COMPILERS = {
  javascript: 'nodejs-20.17.0',
  js: 'nodejs-20.17.0',
  typescript: 'typescript-5.6.2',
  ts: 'typescript-5.6.2',
  python: 'cpython-3.15.2',
  py: 'cpython-3.15.2',
  java: 'openjdk-jdk-22+36',
  csharp: 'mono-6.12.0.199',
  cs: 'mono-6.12.0.199',
  php: 'php-8.3.12',
};

const JUDGE0_LANGUAGE_IDS = {
  javascript: 97, // Node.js 20.17.0
  js: 97,
  typescript: 74, // TypeScript 3.7.4
  ts: 74,
  python: 100, // Python 3.12.5
  py: 100,
  java: 91, // JDK 17.0.6
  csharp: 51, // Mono 6.6.0.161
  cs: 51,
  php: 98, // PHP 8.3.11
};

const normalizeJavaForWandbox = (code) =>
  String(code || '').replace(/\bpublic\s+(class\s+\w+)/, '$1');

const normalizeJavaForJudge0 = (code) => {
  const source = String(code || '');
  if (/\bclass\s+Main\b/.test(source)) {
    return source;
  }
  const match = source.match(/\b(?:public\s+)?class\s+(\w+)/);
  const withoutPublic = source.replace(/\bpublic\s+(class\s+\w+)/, '$1');
  if (!match || !match[1]) {
    return withoutPublic;
  }
  const entryClass = match[1];
  return `${withoutPublic}\n\nclass Main {\n  public static void main(String[] args) throws Exception {\n    ${entryClass}.main(args);\n  }\n}`;
};

const executeOnWandbox = async (lang, sourceCode) => {
  const compiler = WANDBOX_COMPILERS[lang];
  if (!compiler) {
    throw new Error(`Unsupported language: ${lang}`);
  }

  const code = lang === 'java' ? normalizeJavaForWandbox(sourceCode) : sourceCode;
  const response = await fetch(WANDBOX_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ compiler, code }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Wandbox API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const stdout = data.program_output || data.compiler_output || '';
  const stderr = data.program_error || data.compiler_error || '';
  const exitCode = Number(data.status ?? 0);
  const combinedOutput = [stdout, stderr].filter(Boolean).join('\n').trim();

  return {
    provider: 'wandbox',
    language: lang,
    run: {
      stdout,
      stderr,
      code: exitCode,
      output: combinedOutput || (exitCode === 0 ? 'Program executed successfully with no output.' : 'Execution failed.'),
    },
  };
};

const executeOnJudge0 = async (lang, sourceCode) => {
  const languageId = JUDGE0_LANGUAGE_IDS[lang];
  if (!languageId) {
    throw new Error(`Unsupported language: ${lang}`);
  }

  const source_code = lang === 'java' ? normalizeJavaForJudge0(sourceCode) : sourceCode;
  const response = await fetch(JUDGE0_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ language_id: languageId, source_code }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Judge0 API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const stdout = data.stdout || '';
  const stderr = [data.compile_output, data.stderr, data.message].filter(Boolean).join('\n').trim();
  const isAccepted = data.status?.id === 3;
  const combinedOutput = [stdout, stderr].filter(Boolean).join('\n').trim();

  return {
    provider: 'judge0',
    language: lang,
    run: {
      stdout,
      stderr,
      code: isAccepted ? 0 : 1,
      output: combinedOutput || (isAccepted ? 'Program executed successfully with no output.' : data.status?.description || 'Execution failed.'),
    },
  };
};

export const SUPPORTED_LANGUAGES = Object.keys(WANDBOX_COMPILERS);

/**
 * Executes code using Wandbox as primary compiler API and Judge0 CE as fallback.
 * @param {string} language Programming language identifier.
 * @param {string} code Source code to compile and execute.
 */
export const executeSourceCode = async (language, code) => {
  const lang = String(language || '').toLowerCase().trim();
  if (!WANDBOX_COMPILERS[lang]) {
    const err = new Error(`Unsupported language "${language}". Supported: javascript, typescript, python, java, csharp, php`);
    err.statusCode = 400;
    throw err;
  }

  try {
    return await executeOnWandbox(lang, code);
  } catch (wandboxErr) {
    console.warn('[CodeExecutionService] Wandbox failed, falling back to Judge0 CE:', wandboxErr.message);
    return await executeOnJudge0(lang, code);
  }
};
