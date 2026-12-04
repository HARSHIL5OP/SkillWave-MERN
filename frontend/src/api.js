import axiosInstance from "./api/axiosInstance";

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

  // Backend compiler proxy (/api/code/execute -> Wandbox with Judge0 CE fallback)
  try {
    const response = await axiosInstance.post("/code/execute", {
      language,
      code: sourceCode,
    });

    const data = response.data?.data;
    if (data?.run) {
      return data;
    }

    return {
      run: {
        output: "No output received from execution engine.",
        stderr: "",
      },
    };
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
