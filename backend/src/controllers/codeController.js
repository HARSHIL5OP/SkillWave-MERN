import { executeSourceCode } from '../services/codeExecutionService.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// @desc    Execute source code via backend compiler proxy (Wandbox + Judge0 CE fallback)
// @route   POST /api/code/execute
// @access  Private
export const executeCodeProxy = async (req, res, next) => {
  try {
    const language = req.body.language;
    const code = req.body.code ?? req.body.sourceCode;

    if (!language || typeof language !== 'string') {
      return sendError(res, 400, 'Programming language is required');
    }

    if (!code || typeof code !== 'string' || code.trim() === '') {
      return sendError(res, 400, 'Source code is required');
    }

    if (code.length > 100000) {
      return sendError(res, 400, 'Source code exceeds maximum allowed length');
    }

    const result = await executeSourceCode(language, code);
    return sendSuccess(res, 200, 'Code executed', result);
  } catch (error) {
    if (error.statusCode === 400) {
      return sendError(res, 400, error.message);
    }
    console.error('[CodeController] Execution error:', error.message);
    return sendError(res, 502, `Code execution service unavailable: ${error.message}`);
  }
};
