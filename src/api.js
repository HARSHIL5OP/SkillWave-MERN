import axios from "axios";
import { LANGUAGE_VERSIONS } from "./constants.js";

const PISTON_URL = (typeof import.meta !== "undefined" && import.meta.env?.VITE_PISTON_API_URL) || "https://emkc.org/api/v2/piston";
const API = axios.create({
  baseURL: PISTON_URL,
});

export const executeCode = async (language, sourceCode) => {
  // Sandboxed Web Worker execution for JavaScript (isolated from window/localStorage, with 3s timeout)
  if (language === "javascript" || language === "js") {
    return new Promise((resolve) => {
      const workerScript = `
        self.onmessage = function(e) {
          const logs = [];
          const fmt = (a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a));
          const console = {
            log: (...args) => logs.push(args.map(fmt).join(" ")),
            error: (...args) => logs.push("[Error]: " + args.map(fmt).join(" ")),
            warn: (...args) => logs.push("[Warning]: " + args.map(fmt).join(" ")),
            info: (...args) => logs.push(args.map(fmt).join(" ")),
          };
          try {
            const fn = new Function("console", e.data);
            const result = fn(console);
            if (result !== undefined && logs.length === 0) logs.push(String(result));
            self.postMessage({
              output: logs.length > 0 ? logs.join("\\n") : "Program executed successfully with no output.",
              stderr: "",
            });
          } catch (err) {
            self.postMessage({
              output: err.name + ": " + err.message,
              stderr: err.message,
            });
          }
        };
      `;
      const blobUrl = URL.createObjectURL(new Blob([workerScript], { type: "application/javascript" }));
      const worker = new Worker(blobUrl);
      const timer = setTimeout(() => {
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({ run: { output: "Execution timed out (3s limit).", stderr: "Timeout" } });
      }, 3000);

      worker.onmessage = (ev) => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({ run: ev.data });
      };
      worker.onerror = (err) => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({ run: { output: err.message || "Worker error", stderr: err.message || "Worker error" } });
      };
      worker.postMessage(sourceCode);
    });
  }

  // Piston API for multi-language execution (Python, C++, Java, etc.)
  try {
    const response = await API.post("/execute", {
      language: language,
      version: LANGUAGE_VERSIONS[language] || "*",
      files: [
        {
          content: sourceCode,
        },
      ],
    });

    if (response.data?.run) {
      return response.data;
    }

    if (response.data?.message) {
      return {
        run: {
          output: `[Piston Engine Notice]: ${response.data.message}`,
          stderr: response.data.message,
        },
      };
    }

    return response.data;
  } catch (error) {
    const errMsg = error.response?.data?.message || error.message || "Execution service unavailable";
    return {
      run: {
        output: `[Execution Notice]: ${errMsg}`,
        stderr: errMsg,
      },
    };
  }
};
